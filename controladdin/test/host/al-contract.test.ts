import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CITY_MODES, ENTITY_KINDS, EVENT_STATUSES, OPERATIONS } from '../../src/contracts/dto';
import { AL_EVENTS, AL_PROCEDURES } from '../../src/host/al-contract';
import { repositoryRoot } from '../fixtures';

function readAlObject(...segments: string[]): string {
    return readFileSync(path.join(repositoryRoot, 'app', 'src', ...segments), 'utf8');
}

function captures(source: string, pattern: RegExp): string[] {
    return [...source.matchAll(pattern)].flatMap(match => match[1] ?? []);
}

function controlAddInMembers(keyword: 'event' | 'procedure'): Set<string> {
    const source = readAlObject('ControlAddIn', 'CCCentralCity.ControlAddIn.al');
    return new Set(captures(source, new RegExp(String.raw`^\s*${keyword}\s+(\w+)\s*\(`, 'gm')));
}

function enumValueNames(fileName: string): Set<string> {
    return new Set(captures(readAlObject('Contract', fileName), /value\(\s*\d+\s*;\s*"?([^")]+?)"?\s*\)/g));
}

describe('AL contract', () => {
    it('raises exactly the events the host invokes', () => {
        expect(controlAddInMembers('event')).toStrictEqual(new Set(AL_EVENTS));
    });

    it('declares exactly the procedures the add-in exposes', () => {
        expect(controlAddInMembers('procedure')).toStrictEqual(new Set(AL_PROCEDURES));
    });

    it.each([
        ['CCCityOperation.Enum.al', OPERATIONS],
        ['CCCityEventStatus.Enum.al', EVENT_STATUSES],
        ['CCCityEntityKind.Enum.al', ENTITY_KINDS],
        ['CCCityMode.Enum.al', CITY_MODES],
    ])('serializes the values of %s with the names the add-in expects', (fileName, names) => {
        expect(enumValueNames(fileName)).toStrictEqual(new Set(names));
    });
});
