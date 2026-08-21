// SPDX-License-Identifier: GPL-2.0-or-later

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';

export function notifyRendererFailure(error) {
    if (error.starfieldUserNotified)
        return;

    error.starfieldUserNotified = true;
    console.error(`[starfield] Renderer failed: ${error.message}`);
    Main.notifyError(
        _('Starfield could not start'),
        _('GNOME could not create the required OpenGL effect. Your graphics driver or compositor may not provide the required shader support.'));
}
