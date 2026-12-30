
export type CounterMode                           = (typeof counterModes)[number]
type CounterPrimitive<T extends CounterReference> = T extends number ? number : string
export type CounterReference                      = number | string

interface CounterFormat
{
	length:  number
	mode:    string
	padding: string
	prefix:  string
	suffix:  string
}

export interface CounterValue<T extends CounterReference = string>
{
	lastValue:  T
	reference: T
}

const counterModes            = ['alphabetic', 'alphanumeric', 'numeric'] as const
export const maxCounterLength = 255

export function assertNumericCounter(format: CounterFormat)
{
	if ((format.mode !== 'numeric') || format.prefix || format.suffix || (format.padding && format.length)) {
		throw new TypeError('A number counter requires numeric mode without prefix, suffix or padding')
	}
}

export function formatCounter(position: bigint, format: CounterFormat)
{
	return formatReference(formatNumber(position, format.mode), format)
}

export function formatNumber(value: bigint, mode: string): string
{
	switch (mode) {
		case 'alphabetic': {
			let result = ''
			while (value > 0n) {
				value --
				result = String.fromCharCode(65 + Number(value % 26n)) + result
				value /= 26n
			}
			return result
		}
		case 'alphanumeric': return value.toString(36).toUpperCase()
		case 'numeric':      return value.toString()
		default:             throw new RangeError(`Invalid counter mode: ${mode}`)
	}
}

export function formatReference(digits: string, { length, padding, prefix, suffix }: CounterFormat)
{
	const size = [...(prefix + digits + suffix)].length
	if (!Number.isSafeInteger(length) || (length < 0) || (Math.max(size, length) > maxCounterLength)) {
		throw new RangeError('Invalid counter length')
	}

	const pattern = [...padding]
	const fill    = pattern.length
		? Array.from({ length: Math.max(0, length - size) }, (_, index) => pattern[index % pattern.length]).join('')
		: ''

	return prefix + fill + digits + suffix
}

export function isCounterMode(value: unknown): value is CounterMode
{
	return (counterModes as readonly unknown[]).includes(value)
}

function isCounterValue(value: string, mode: CounterMode)
{
	switch (mode) {
		case 'alphabetic':   return !/[^A-Z]/.test(value)
		case 'alphanumeric': return !/[^0-9A-Z]/.test(value)
		case 'numeric':      return !/[^0-9]/.test(value)
	}
}

export async function nextCounterValue<T extends CounterReference>(
	counter: CounterFormat & { lastValue: T, start?: 0 | 1 },
	isUsed: (reference: CounterPrimitive<T>) => boolean | Promise<boolean>,
	usedValues: () => Iterable<CounterPrimitive<T>> | Promise<Iterable<CounterPrimitive<T>>> = () => []
): Promise<CounterValue<CounterPrimitive<T>>>
{
	const numeric = typeof counter.lastValue === 'number'
	if (numeric) {
		assertNumericCounter(counter)
		numericCounterReference(String(counter.lastValue))
	}
	const convert = (value: string) => (numeric ? numericCounterReference(value) : value) as CounterPrimitive<T>
	const next    = await nextRawCounterValue(
		{ ...counter, lastValue: String(counter.lastValue) },
		value => isUsed(convert(value)),
		usedValues,
		counter.start
	)

	return { lastValue: convert(next.lastValue), reference: convert(next.reference) }
}

export async function nextRawCounterValue(
	counter: CounterFormat & { lastValue: string },
	isUsed: (reference: string) => boolean | Promise<boolean>,
	usedValues: () => Iterable<CounterReference> | Promise<Iterable<CounterReference>>,
	start: 0 | 1 = 1
): Promise<CounterValue>
{
	const { mode } = counter
	if (!isCounterMode(mode)) {
		throw new RangeError(`Invalid counter mode: ${mode}`)
	}
	const lastValue = isCounterValue(counter.lastValue, mode)
		? counter.lastValue
		: String(rewindCounterValue(await usedValues(), mode) ?? '')
	if ((start === 0) && (mode === 'alphabetic')) {
		throw new TypeError('Alphabetic counters have no zero reference')
	}
	let position = (!lastValue && (start === 0))
		? -1n
		: parseCounterValue(lastValue, mode)
	do {
		position ++
		const raw       = formatNumber(position, mode)
		const reference = formatReference(raw, counter)
		if (!await isUsed(reference)) {
			return { lastValue: raw, reference }
		}
	} while (true)
}

export function numericCounterReference(value: string)
{
	const number = Number(value)
	if (!Number.isSafeInteger(number)) {
		throw new RangeError('Counter reference must be a safe integer')
	}

	return number
}

function parseCounterValue(value: string, mode: CounterMode)
{
	if (mode === 'numeric') {
		return BigInt(value || '0')
	}
	const base   = (mode === 'alphabetic') ? 26n : 36n
	const offset = (mode === 'alphabetic') ? 9 : 0
	let   parsed = 0n
	for (const digit of value) {
		parsed = parsed * base + BigInt(parseInt(digit, 36) - offset)
	}

	return parsed
}

export function rawCounterValue(reference: CounterReference, format: CounterFormat)
{
	if (typeof reference === 'number') {
		return String(reference)
	}
	const { prefix, suffix } = format
	if (!reference.startsWith(prefix) || !reference.endsWith(suffix)) return undefined
	const body = reference.slice(prefix.length, reference.length - suffix.length)
	let   match: string | undefined
	for (let index = 0; index < body.length; index ++) {
		const value = body.slice(index)
		if (!isCounterValue(value, 'alphanumeric') || ((value.length > 1) && value.startsWith('0'))) continue
		if (formatReference(value, format) !== reference) continue
		if (match !== undefined) return undefined
		match = value
		if (!format.padding) break
	}
	return match
}

export function rewindCounterValue<T extends CounterReference>(
	values: Iterable<T>, mode: CounterMode = 'alphanumeric', before?: string
) {
	let greatest = ''
	let result: T | undefined
	for (const candidate of values) {
		const raw = String(candidate)
		if (!isCounterValue(raw, mode)) continue
		const value = (mode === 'alphabetic') ? raw : raw.replace(/^0+(?=.)/, '')
		// A deletion must never advance the sequence to a higher imported reference.
		if (before && ((value.length > before.length) || ((value.length === before.length) && (value >= before)))) continue
		if ((value.length > greatest.length) || ((value.length === greatest.length) && (value > greatest))) {
			greatest = value
			result   = candidate
		}
	}

	return result
}
