import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {notifyRendererFailure} from './shell/errorNotification.js';
import {Starfield} from './shell/starfield.js';

export default class StarfieldExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        try {
            this._starfield = new Starfield(this._settings);
        } catch (error) {
            notifyRendererFailure(error);
            this._starfield = null;
        }
    }

    disable() {
        if (this._starfield)
            this._starfield.destroy();
        this._starfield = null;
        this._settings = null;
    }
}
