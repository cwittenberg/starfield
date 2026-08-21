// SPDX-License-Identifier: GPL-2.0-or-later

import Adw from 'gi://Adw';

import {
    addColorSetting,
    addComboSetting,
    addScaleSetting,
    addSwitchSetting,
} from './widgets.js';

const MIN_FLIGHT_SPEED = 10;
const MAX_FLIGHT_SPEED = 300;
const MAX_WARP = 9;

function formatWarpSpeed(speed, _) {
    const progress = (speed - MIN_FLIGHT_SPEED) /
        (MAX_FLIGHT_SPEED - MIN_FLIGHT_SPEED);
    const warp = 1 + progress * (MAX_WARP - 1);
    const roundedWarp = Math.round(warp * 10) / 10;
    return `${_('Warp')} ${roundedWarp}`;
}

export function buildAppearancePage(settings, _) {
    const page = new Adw.PreferencesPage({
        icon_name: 'preferences-desktop-appearance-symbolic',
        title: _('Flight'),
    });
    const flightGroup = new Adw.PreferencesGroup({
        title: _('Flight path'),
        description: _('Choose how the starship moves through the field.'),
    });
    page.add(flightGroup);

    addComboSetting(settings, flightGroup, {
        key: 'flight-mode',
        labels: [
            _('Forward — fly through stars'),
            _('Left to right'),
            _('Right to left'),
            _('Follow pointer — steer the ship'),
        ],
        values: ['forward', 'left-to-right', 'right-to-left', 'pointer'],
        title: _('Flight mode'),
        subtitle: _('Pointer steering moves the perspective vanishing point without intercepting clicks.'),
    });
    addScaleSetting(settings, flightGroup, {
        key: 'flight-speed',
        title: _('Flight speed'),
        subtitle: _('Control the apparent starship velocity.'),
        minimum: MIN_FLIGHT_SPEED,
        maximum: MAX_FLIGHT_SPEED,
        step: 5,
        formatValue: value => formatWarpSpeed(value, _),
        valueWidthChars: 9,
    });

    const starsGroup = new Adw.PreferencesGroup({
        title: _('Stars'),
        description: _('Shape the depth, brightness, and motion of the field.'),
    });
    page.add(starsGroup);
    addScaleSetting(settings, starsGroup, {
        key: 'star-density',
        title: _('Star density'),
        subtitle: _('Increase or reduce the number of independently projected stars.'),
        minimum: 25,
        maximum: 200,
        step: 5,
        unit: '%',
    });
    addColorSetting(settings, starsGroup, {
        key: 'star-color',
        title: _('Star color'),
        subtitle: _('Tint every star while preserving its individual brightness and depth.'),
        dialogTitle: _('Choose star color'),
        presets: [
            {label: _('White'), color: '#ffffff'},
            {label: _('Violet'), color: '#7755aa'},
            {label: _('Teal'), color: '#126b73'},
        ],
    });
    addScaleSetting(settings, starsGroup, {
        key: 'star-size',
        title: _('Star size'),
        subtitle: _('Resize the anti-aliased star cores and subtle flares.'),
        minimum: 50,
        maximum: 200,
        step: 5,
        unit: '%',
    });
    addScaleSetting(settings, starsGroup, {
        key: 'streak-length',
        title: _('Motion streaks'),
        subtitle: _('Lengthen the tapered trails produced by fast nearby stars.'),
        minimum: 0,
        maximum: 150,
        step: 5,
        unit: '%',
    });
    addSwitchSetting(
        settings,
        starsGroup,
        'twinkle-enabled',
        _('Natural twinkle'),
        _('Add restrained brightness variation, strongest on distant stars.')
    );
    addSwitchSetting(
        settings,
        starsGroup,
        'nebula-enabled',
        _('Space haze'),
        _('Add a subtle blue-violet depth haze behind the stars.')
    );
    addScaleSetting(settings, starsGroup, {
        key: 'effect-opacity',
        title: _('Transparency'),
        subtitle: _('Lower this for a subtle effect over the wallpaper.'),
        minimum: 10,
        maximum: 100,
        step: 5,
        unit: '%',
    });
    addScaleSetting(settings, starsGroup, {
        key: 'background-darkness',
        title: _('Background darkness'),
        subtitle: _('Control the deep-space shading without dimming star detail.'),
        minimum: 0,
        maximum: 100,
        step: 5,
        unit: '%',
    });

    const performanceGroup = new Adw.PreferencesGroup({
        title: _('Performance'),
        description: _('Balanced defaults reduce fill-rate cost while retaining smooth edges.'),
    });
    page.add(performanceGroup);
    addScaleSetting(settings, performanceGroup, {
        key: 'render-scale',
        title: _('Render quality'),
        subtitle: _('Higher internal resolution produces finer stars and uses more GPU time.'),
        minimum: 50,
        maximum: 100,
        step: 1,
        unit: '%',
    });
    addScaleSetting(settings, performanceGroup, {
        key: 'frame-rate',
        title: _('Frame rate'),
        subtitle: _('Limit animation updates to reduce compositor work.'),
        minimum: 15,
        maximum: 60,
        step: 1,
        unit: _(' fps'),
    });

    return page;
}
