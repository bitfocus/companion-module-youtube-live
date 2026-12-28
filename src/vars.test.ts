import { describe, expect, test } from 'vitest';

//require("leaked-handles");
import { declareVars, getBroadcastVars, getStreamVars, exportVars, type VariableContent } from './vars.js';
import type { Broadcast, StateMemory } from './cache.js';
import { BroadcastLifecycle } from './lifecycle.js';
import { StreamHealth, StreamStatus, Visibility } from './types.js';
import type { CompanionVariableDefinition } from '@companion-module/base';
import { clone } from './common.js';

const SampleMemory: StateMemory = {
	Broadcasts: {
		broadcastID: {
			Id: 'broadcastID',
			Name: 'Test Broadcast',
			MonitorStreamEnabled: true,
			Status: BroadcastLifecycle.Live,
			BoundStreamId: 'streamID',
			ScheduledStartTime: '2021-11-30T20:00:00',
			ActualStartTime: null,
			LiveChatId: 'livechatID',
			LiveConcurrentViewers: '0',
			Description: '',
			Visibility: Visibility.Public,
		},
	},
	Streams: {
		streamID: {
			Id: 'streamID',
			Health: StreamHealth.Good,
			Status: StreamStatus.Inactive,
		},
	},
	UnfinishedBroadcasts: [],
};

function hasAny(vars: CompanionVariableDefinition[] | VariableContent[], name: string): boolean {
	let found = false;

	vars.forEach((variable: { name: string }) => {
		found = found || variable.name == name;
	});

	return found;
}

describe('Variable declarations', () => {
	test('No variables without broadcasts', () => {
		const data: StateMemory = { Broadcasts: {}, Streams: {}, UnfinishedBroadcasts: [] };
		const result = declareVars(data, 0);
		expect(result).toHaveLength(0);
	});

	test('Lifecycle, health, visibility added for each broadcast', () => {
		const result = declareVars(SampleMemory, 0);

		expect(result).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					variableId: 'broadcast_broadcastID_lifecycle',
				}),
			])
		);

		expect(result).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					variableId: 'broadcast_broadcastID_health',
				}),
			])
		);

		expect(result).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					variableId: 'broadcast_broadcastID_visibility',
				}),
			])
		);
	});

	test('Unfinished variables added for each unfinished broadcast', () => {
		const result = declareVars(SampleMemory, 1);

		expect(result).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					variableId: 'unfinished_0',
				}),
			])
		);

		expect(result).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					variableId: 'unfinished_short_0',
				}),
			])
		);

		expect(result).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					variableId: 'unfinished_state_0',
				}),
			])
		);

		expect(result).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					variableId: 'unfinished_health_0',
				}),
			])
		);

		expect(result).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					variableId: 'unfinished_concurrent_viewers_0',
				}),
			])
		);

		expect(result).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					variableId: 'unfinished_visibility_0',
				}),
			])
		);
	});
});

describe('Variable values', () => {
	test('No variables without broadcasts', () => {
		const data: StateMemory = { Broadcasts: {}, Streams: {}, UnfinishedBroadcasts: [] };
		const result = exportVars(data, 0);
		expect(result).toHaveLength(0);
	});

	test('Lifecycle, health, visibility added for each broadcast', () => {
		const result = exportVars(SampleMemory, 1);
		expect(hasAny(result, 'broadcast_broadcastID_lifecycle')).toBeTruthy();
		expect(hasAny(result, 'broadcast_broadcastID_health')).toBeTruthy();
		expect(hasAny(result, 'broadcast_broadcastID_visibility')).toBeTruthy();
	});

	test('Broadcasts without bound stream are handled', () => {
		const data = clone(SampleMemory);
		data.Broadcasts.broadcastID.BoundStreamId = '';
		const result = exportVars(data, 1);
		expect(hasAny(result, 'broadcast_broadcastID_health')).toBeFalsy();
	});

	test('Broadcasts with unknown bound stream are handled', () => {
		const data = clone(SampleMemory);
		data.Broadcasts.broadcastID.BoundStreamId = 'hello';
		const result = exportVars(data, 1);
		expect(hasAny(result, 'broadcast_broadcastID_health')).toBeFalsy();
	});

	test('All lifecycle strings have nonzero length', () => {
		const inputs: Broadcast[] = Object.values(BroadcastLifecycle).map((phase: BroadcastLifecycle): Broadcast => {
			const broadcast: Broadcast = clone(SampleMemory.Broadcasts.broadcastID);
			broadcast.Status = phase;
			return broadcast;
		});

		inputs.forEach((memory) => {
			const output = getBroadcastVars(memory);
			expect(output[0].name.length).toBeGreaterThan(0);
		});
	});

	test('All visibility strings have nonzero length', () => {
		const inputs: Broadcast[] = Object.values(Visibility).map((visibility: Visibility): Broadcast => {
			const broadcast: Broadcast = clone(SampleMemory.Broadcasts.broadcastID);
			broadcast.Visibility = visibility;
			return broadcast;
		});

		inputs.forEach((memory) => {
			const output = getBroadcastVars(memory);
			expect(output[0].name.length).toBeGreaterThan(0);
		});
	});

	test('Stream status variable carries the status of the bound stream', () => {
		const memory: StateMemory = clone(SampleMemory);
		memory.Streams.streamID.Status = StreamStatus.Active;
		const output = getStreamVars(memory.Broadcasts.broadcastID, memory.Streams.streamID);
		expect(output).toContainEqual({ name: 'broadcast_broadcastID_stream_status', value: 'active' });
	});

	test('Stream status variable is declared for each broadcast', () => {
		const result = declareVars(SampleMemory, 0);
		expect(result).toContainEqual(expect.objectContaining({ variableId: 'broadcast_broadcastID_stream_status' }));
	});

	test('All health strings have nonzero length', () => {
		const inputs: StateMemory[] = Object.values(StreamHealth).map((health: StreamHealth): StateMemory => {
			const memory: StateMemory = clone(SampleMemory);
			memory.Streams.streamID.Health = health;
			return memory;
		});

		inputs.forEach((memory) => {
			const output = getStreamVars(memory.Broadcasts.broadcastID, memory.Streams.streamID);
			expect(output[0].name.length).toBeGreaterThan(0);
		});
	});
});
