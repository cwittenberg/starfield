// SPDX-License-Identifier: GPL-2.0-or-later

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

function parseColor(color) {
    const rgba = new Gdk.RGBA();
    if (!rgba.parse(color))
        rgba.parse('#ffffff');
    return rgba;
}

function rgbaToHex(rgba) {
    const channel = value => Math.round(value * 255)
        .toString(16).padStart(2, '0');
    return `#${channel(rgba.red)}${channel(rgba.green)}${channel(rgba.blue)}`;
}

function createPresetButton(preset, colorButton) {
    const rgba = parseColor(preset.color);
    const swatch = new Gtk.DrawingArea({
        height_request: 16,
        valign: Gtk.Align.CENTER,
        width_request: 16,
    });
    swatch.set_draw_func((_area, context, width, height) => {
        const radius = Math.min(width, height) / 2 - 1;
        context.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
        context.setSourceRGBA(rgba.red, rgba.green, rgba.blue, 1);
        context.fillPreserve();
        const border = rgba.red + rgba.green + rgba.blue > 2.4 ? 0.35 : 0.82;
        context.setSourceRGBA(border, border, border, 1);
        context.setLineWidth(1);
        context.stroke();
    });
    const content = new Gtk.Box({spacing: 6});
    content.append(swatch);
    content.append(new Gtk.Label({label: preset.label}));
    const button = new Gtk.Button({
        child: content,
        tooltip_text: preset.color,
        valign: Gtk.Align.CENTER,
    });
    button.add_css_class('flat');
    button.connect('clicked', () => {
        colorButton.set_rgba(rgba);
    });
    return button;
}

export function addSwitchSetting(settings, group, key, title, subtitle) {
    const row = new Adw.SwitchRow({title, subtitle});
    group.add(row);
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
}

export function addScaleSetting(settings, group, options) {
    const formatValue = options.formatValue ??
        (value => `${Math.round(value)}${options.unit}`);
    const row = new Adw.ActionRow({
        title: options.title,
        subtitle: options.subtitle,
    });
    const scale = Gtk.Scale.new_with_range(
        Gtk.Orientation.HORIZONTAL,
        options.minimum,
        options.maximum,
        options.step
    );
    scale.valign = Gtk.Align.CENTER;
    scale.hexpand = true;
    scale.set_size_request(300, -1);
    scale.digits = 0;
    scale.draw_value = false;
    scale.set_value(settings.get_double(options.key));
    const valueLabel = new Gtk.Label({
        label: formatValue(scale.get_value()),
        width_chars: options.valueWidthChars ?? 7,
        xalign: 1,
    });
    scale.connect('value-changed', () => {
        valueLabel.label = formatValue(scale.get_value());
    });
    settings.bind(
        options.key, scale, 'value', Gio.SettingsBindFlags.DEFAULT);
    row.add_suffix(scale);
    row.add_suffix(valueLabel);
    row.set_activatable_widget(scale);
    group.add(row);
}

export function addComboSetting(settings, group, options) {
    const selected = Math.max(
        0, options.values.indexOf(settings.get_string(options.key)));
    const row = new Adw.ComboRow({
        model: Gtk.StringList.new(options.labels),
        selected,
        subtitle: options.subtitle,
        title: options.title,
    });
    row.connect('notify::selected', () => {
        settings.set_string(options.key, options.values[row.selected]);
    });
    settings.connect(`changed::${options.key}`, () => {
        const index = options.values.indexOf(settings.get_string(options.key));
        row.selected = Math.max(0, index);
    });
    group.add(row);
}

export function addColorSetting(settings, group, options) {
    const row = new Adw.ActionRow({
        title: options.title,
        subtitle: options.subtitle,
    });
    const dialog = new Gtk.ColorDialog({
        title: options.dialogTitle,
        with_alpha: false,
    });
    const colorButton = Gtk.ColorDialogButton.new(dialog);
    colorButton.set_rgba(parseColor(settings.get_string(options.key)));
    colorButton.valign = Gtk.Align.CENTER;
    colorButton.connect('notify::rgba', () => {
        const color = rgbaToHex(colorButton.get_rgba());
        if (settings.get_string(options.key) !== color)
            settings.set_string(options.key, color);
    });
    settings.connect(`changed::${options.key}`, () => {
        const storedColor = settings.get_string(options.key).toLowerCase();
        if (rgbaToHex(colorButton.get_rgba()) !== storedColor)
            colorButton.set_rgba(parseColor(storedColor));
    });

    const presets = new Gtk.Box({
        spacing: 3,
        valign: Gtk.Align.CENTER,
    });
    for (const preset of options.presets)
        presets.append(createPresetButton(preset, colorButton));
    row.add_suffix(presets);
    row.add_suffix(colorButton);
    row.set_activatable_widget(colorButton);
    group.add(row);
}
