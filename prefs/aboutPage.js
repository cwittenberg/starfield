// SPDX-License-Identifier: GPL-2.0-or-later

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

const PROJECT_URL = 'https://github.com/cwittenberg/starfield';

function createLinkButton(title, uri, styleClass = null) {
    const button = new Gtk.LinkButton({
        hexpand: true,
        label: title,
        uri,
        valign: Gtk.Align.CENTER,
    });
    if (styleClass)
        button.add_css_class(styleClass);
    return button;
}

export function buildAboutPage(prefs, _) {
    const page = new Adw.PreferencesPage({
        icon_name: 'help-about-symbolic',
        title: _('About'),
    });
    const group = new Adw.PreferencesGroup();
    group.add(new Adw.ActionRow({
        title: _('Starfield Flight'),
        subtitle: _('A cinematic, perspective-correct starship starfield for the GNOME desktop.'),
    }));

    const linkBox = new Gtk.Box({
        halign: Gtk.Align.CENTER,
        homogeneous: true,
        margin_bottom: 16,
        margin_top: 16,
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
    });
    linkBox.append(createLinkButton(
        _('Buy me a coffee'),
        'https://ko-fi.com/cwittenberg',
        'suggested-action'
    ));
    linkBox.append(createLinkButton(
        _('Report a Bug'),
        `${PROJECT_URL}/issues/new?template=bug_report.md`
    ));
    linkBox.append(createLinkButton(
        _('Request a Feature'),
        `${PROJECT_URL}/issues/new?template=feature_request.md`
    ));
    group.add(linkBox);
    group.add(new Adw.ActionRow({
        title: _('Developer'),
        subtitle: 'Christian Wittenberg',
    }));
    let versionString = _('Local / EGO (Auto-injected)');
    if (prefs.metadata.version !== undefined)
        versionString = prefs.metadata.version.toString();
    group.add(new Adw.ActionRow({
        title: _('Version'),
        subtitle: versionString,
    }));
    group.add(new Adw.ActionRow({
        title: _('Graphics requirement'),
        subtitle: _('Requires an OpenGL-capable compositor; CPU-only rendering is not supported.'),
    }));
    page.add(group);
    return page;
}
