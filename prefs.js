// SPDX-License-Identifier: GPL-2.0-or-later

import {
    ExtensionPreferences,
    gettext as _,
} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {buildAboutPage} from './prefs/aboutPage.js';
import {buildAppearancePage} from './prefs/appearancePage.js';

export default class StarfieldPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        window.set_default_size(760, 760);
        window._settings = this.getSettings();
        window.add(buildAppearancePage(window._settings, _));
        window.add(buildAboutPage(this, _));
    }
}
