// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {StarfieldEffect} from './starfieldEffect.js';

const MODE_VALUES = {
    forward: 0,
    'left-to-right': 1,
    'right-to-left': 2,
    pointer: 3,
};

function parseStarColor(color) {
    const match = /^#([0-9a-f]{6})$/i.exec(color);
    if (!match)
        return [1, 1, 1];

    const value = Number.parseInt(match[1], 16);
    return [
        ((value >> 16) & 0xff) / 255,
        ((value >> 8) & 0xff) / 255,
        (value & 0xff) / 255,
    ];
}

function readSettings(settings) {
    return {
        backgroundDarkness: settings.get_double('background-darkness'),
        density: settings.get_double('star-density'),
        frameRate: settings.get_double('frame-rate'),
        mode: settings.get_string('flight-mode'),
        nebulaEnabled: settings.get_boolean('nebula-enabled'),
        opacity: settings.get_double('effect-opacity'),
        renderScale: settings.get_double('render-scale'),
        size: settings.get_double('star-size'),
        speed: settings.get_double('flight-speed'),
        starColor: settings.get_string('star-color'),
        streakLength: settings.get_double('streak-length'),
        twinkleEnabled: settings.get_boolean('twinkle-enabled'),
    };
}

function settingsEqual(first, second) {
    return first.backgroundDarkness === second.backgroundDarkness &&
        first.density === second.density &&
        first.frameRate === second.frameRate &&
        first.mode === second.mode &&
        first.nebulaEnabled === second.nebulaEnabled &&
        first.opacity === second.opacity &&
        first.renderScale === second.renderScale &&
        first.size === second.size &&
        first.speed === second.speed &&
        first.starColor === second.starColor &&
        first.streakLength === second.streakLength &&
        first.twinkleEnabled === second.twinkleEnabled;
}

class MonitorStarfield {
    constructor(monitor, settings) {
        this._monitor = monitor;
        this._pointer = [0.5, 0.5];
        const renderRatio = settings.renderScale / 100;
        const renderWidth = Math.max(1, Math.ceil(monitor.width * renderRatio));
        const renderHeight = Math.max(1, Math.ceil(monitor.height * renderRatio));
        this._actor = new Clutter.Actor({
            clip_to_allocation: true,
            height: monitor.height,
            reactive: false,
            width: monitor.width,
            x: monitor.x,
            y: monitor.y,
        });
        this._surface = new St.Widget({
            height: renderHeight,
            reactive: false,
            scale_x: monitor.width / renderWidth,
            scale_y: monitor.height / renderHeight,
            style: 'background-color: white;',
            width: renderWidth,
        });
        this._surface.set_pivot_point(0, 0);
        this._actor.add_child(this._surface);
        this._effect = new StarfieldEffect({name: 'starfield-effect'});
        this._surface.add_effect(this._effect);
        this._effect.setResolution(renderWidth, renderHeight);
        this._effect.setMonitorGeometry(
            monitor.x, monitor.y, monitor.width, monitor.height);
        this._effect.setPointer(0.5, 0.5);
        this.applySettings(settings);
        Main.layoutManager._backgroundGroup.add_child(this._actor);
    }

    applySettings(settings) {
        this._mode = settings.mode;
        this._effect.setMode(MODE_VALUES[settings.mode]);
        this._effect.setSpeed(settings.speed);
        this._effect.setDensity(settings.density);
        this._effect.setStarSize(settings.size);
        this._effect.setStarColor(...parseStarColor(settings.starColor));
        this._effect.setStreakLength(settings.streakLength);
        this._effect.setOpacity(settings.opacity);
        this._effect.setBackgroundDarkness(settings.backgroundDarkness);
        this._effect.setTwinkleEnabled(settings.twinkleEnabled);
        this._effect.setNebulaEnabled(settings.nebulaEnabled);
        this._effect.queue_repaint();
    }

    tick(seconds, stagePointer) {
        if (!this._actor.is_mapped())
            return;

        if (this._mode === 'pointer') {
            const targetX =
                (stagePointer[0] - this._monitor.x) / this._monitor.width;
            const targetY =
                (stagePointer[1] - this._monitor.y) / this._monitor.height;
            this._pointer[0] += (targetX - this._pointer[0]) * 0.12;
            this._pointer[1] += (targetY - this._pointer[1]) * 0.12;
            this._effect.setPointer(this._pointer[0], this._pointer[1]);
        }
        this._effect.setTime(seconds);
    }

    destroy() {
        this._effect = null;
        this._surface = null;
        this._actor.destroy();
        this._actor = null;
        this._monitor = null;
        this._pointer = null;
    }
}

export class Starfield {
    constructor(settings) {
        this._settings = settings;
        this._monitorStarfields = [];
        this._animationSourceId = null;
        this._startTime = GLib.get_monotonic_time();
        this._settingsSnapshot = readSettings(settings);
        this._rebuildMonitors();

        Main.layoutManager.connectObject(
            'monitors-changed', () => this._rebuildMonitors(), this);
        this._settings.connectObject(
            'changed', () => this._syncSettings(), this);
        this._startClock();
    }

    _startClock() {
        if (this._animationSourceId) {
            GLib.Source.remove(this._animationSourceId);
            this._animationSourceId = null;
        }

        const interval = Math.round(1000 / this._settingsSnapshot.frameRate);
        this._animationSourceId = GLib.timeout_add(
            GLib.PRIORITY_LOW, interval, () => {
                const seconds = (GLib.get_monotonic_time() - this._startTime) /
                    1000000;
                const pointer = this._settingsSnapshot.mode === 'pointer'
                    ? global.get_pointer()
                    : [0, 0];
                for (const monitorStarfield of this._monitorStarfields)
                    monitorStarfield.tick(seconds % 4096, pointer);

                return GLib.SOURCE_CONTINUE;
            });
        GLib.Source.set_name_by_id(
            this._animationSourceId, '[starfield] update shader time');
    }

    _rebuildMonitors() {
        const replacements = [];
        try {
            for (const monitor of Main.layoutManager.monitors)
                replacements.push(new MonitorStarfield(
                    monitor, this._settingsSnapshot));
        } catch (error) {
            for (const monitorStarfield of replacements)
                monitorStarfield.destroy();
            throw error;
        }

        for (const monitorStarfield of this._monitorStarfields)
            monitorStarfield.destroy();
        this._monitorStarfields = replacements;
    }

    _syncSettings() {
        const previous = this._settingsSnapshot;
        const next = readSettings(this._settings);
        if (settingsEqual(previous, next))
            return;

        this._settingsSnapshot = next;
        if (previous.renderScale !== next.renderScale)
            this._rebuildMonitors();
        else
            this._monitorStarfields.forEach(field => field.applySettings(next));

        if (previous.frameRate !== next.frameRate)
            this._startClock();
    }

    destroy() {
        if (this._animationSourceId) {
            GLib.Source.remove(this._animationSourceId);
            this._animationSourceId = null;
        }
        Main.layoutManager.disconnectObject(this);
        this._settings.disconnectObject(this);

        for (const monitorStarfield of this._monitorStarfields)
            monitorStarfield.destroy();
        this._monitorStarfields = null;
        this._settingsSnapshot = null;
        this._settings = null;
    }
}
