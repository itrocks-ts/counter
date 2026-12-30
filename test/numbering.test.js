const assert                 = require('node:assert/strict')
const test                   = require('node:test')
const { nextCounterValue }   = require('../cjs/counter')
const { rewindCounterValue } = require('../cjs/counter')

const counter = { lastValue: '', length: 0, mode: 'alphanumeric', padding: '', prefix: '#', suffix: '' }

test('a fresh sequence starts at one unless zero was requested', async () =>
{
	assert.equal((await nextCounterValue(counter, () => false)).reference, '#1')
	assert.equal((await nextCounterValue({ ...counter, start: 0 }, () => false)).reference, '#0')
})

test('deleting the last reference can only rewind, even with higher imported values', () =>
{
	assert.equal(rewindCounterValue(['R1', 'RP3'], 'alphanumeric', '0'), undefined)
	assert.equal(rewindCounterValue(['0', '2', 'R1'], 'alphanumeric', '3'), '2')
})

test('each formatted candidate is checked, including zero and consecutive imported values', async () =>
{
	const checked = []
	const taken   = new Set(['#0', '#1', '#R1', '#RP1'])
	const next    = await nextCounterValue({ ...counter, start: 0 }, async reference =>
	{
		checked.push(reference)
		return taken.has(reference)
	})

	assert.deepEqual(checked, ['#0', '#1', '#2'])
	assert.deepEqual(next, { lastValue: '2', reference: '#2' })
})

test('the first available reference after an imported block is retained', async () =>
{
	const taken = new Set(['#R1', '#R2', '#R3', '#R5'])
	const next  = await nextCounterValue({ ...counter, lastValue: 'R0' }, value => taken.has(value))

	assert.deepEqual(next, { lastValue: 'R4', reference: '#R4' })
})
