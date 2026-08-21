// SPDX-License-Identifier: GPL-2.0-or-later

import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';

import {notifyRendererFailure} from './errorNotification.js';

const LAYER_COUNT = 5;

const SHADER_DECLARATIONS = `
uniform float star_time;
uniform vec2 star_resolution;
uniform vec2 star_pointer;
uniform float star_mode;
uniform float star_speed;
uniform float star_density;
uniform float star_size;
uniform vec3 star_tint;
uniform float star_streak;
uniform vec2 star_monitor_origin;
uniform vec2 star_monitor_size;
uniform float star_opacity;
uniform float star_darkness;
uniform float star_twinkle;
uniform float star_nebula;

float star_hash11(float value) {
    value = fract(value * 0.1031);
    value *= value + 33.33;
    value *= value + value;
    return fract(value);
}

vec2 star_hash22(vec2 value) {
    vec3 p = fract(vec3(value.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.xx + p.yz) * p.zy);
}

float star_segment_distance(vec2 point, vec2 head, vec2 tail,
        out float position) {
    vec2 segment = tail - head;
    float squared_length = max(dot(segment, segment), 0.0001);
    position = clamp(dot(point - head, segment) / squared_length, 0.0, 1.0);
    return length(point - head - segment * position);
}
`;

const SHADER_CODE = `
vec2 screen_uv = cogl_tex_coord_in[0].xy;
vec2 resolution = max(star_resolution, vec2(1.0));
float aspect = resolution.x / resolution.y;
float speed = clamp(star_speed, 0.10, 3.0);
float density = clamp(star_density, 0.25, 2.0);
float size_scale = clamp(star_size, 0.50, 2.0);
float streak_scale = clamp(star_streak, 0.0, 1.5);
bool perspective_mode = star_mode < 0.5 || star_mode > 2.5;
vec2 vanishing_point = star_mode > 2.5
    ? clamp(star_pointer, vec2(-0.15), vec2(1.15))
    : vec2(0.5);
vec2 perspective_position =
    (screen_uv - vanishing_point) * vec2(aspect, 1.0);
vec3 accumulated_color = vec3(0.0);
float accumulated_light = 0.0;

for (int layer = 0; layer < ${LAYER_COUNT}; layer++) {
    float layer_value = float(layer);
    float depth;
    vec2 field_position;
    vec2 star_uv;
    vec2 motion_direction;
    vec2 cell;
    vec2 random_value;
    float trail_pixels;
    float near_factor;
    vec2 layer_offset = vec2(layer_value * 37.71, layer_value * -19.43);

    if (perspective_mode) {
        depth = fract(1.0 - star_time * speed * 0.105 +
            (layer_value + 0.35) / ${LAYER_COUNT}.0);
        near_factor = 1.0 - depth;
        float grid_scale = max(0.45,
            (8.4 + layer_value * 0.31) * mix(0.76, 1.24, density) * depth);
        field_position = perspective_position * grid_scale + layer_offset;
        cell = floor(field_position);
        random_value = star_hash22(cell + layer_offset * 1.73);
        vec2 star_position =
            (cell + random_value - layer_offset) / grid_scale;
        star_uv = vanishing_point + star_position / vec2(aspect, 1.0);
        vec2 radial_pixels = (star_uv - vanishing_point) * resolution;
        motion_direction = radial_pixels /
            max(length(radial_pixels), 0.0001);
        trail_pixels = streak_scale * speed * near_factor * near_factor * 82.0;
    } else {
        depth = (layer_value + 0.65) / (${LAYER_COUNT}.0 + 0.35);
        near_factor = 1.0 - depth;
        float direction = star_mode < 1.5 ? 1.0 : -1.0;
        float cell_size = mix(80.0, 165.0, near_factor) /
            mix(0.76, 1.24, density);
        float travel = star_time * speed * mix(1.2, 4.8, near_factor);
        vec2 global_pixel = star_monitor_origin +
            screen_uv * star_monitor_size;
        field_position = global_pixel / cell_size -
            vec2(direction * travel, 0.0) + layer_offset;
        cell = floor(field_position);
        random_value = star_hash22(cell + layer_offset * 1.73);
        vec2 global_star_pixel = (cell + random_value +
            vec2(direction * travel, 0.0) - layer_offset) * cell_size;
        star_uv = (global_star_pixel - star_monitor_origin) /
            star_monitor_size;
        motion_direction = vec2(direction, 0.0);
        trail_pixels = streak_scale * speed * mix(12.0, 68.0, near_factor);
    }

    float identity = dot(cell, vec2(17.17, 91.73)) + layer_value * 53.11;
    float occupancy = step(
        mix(0.78, 0.43, clamp(density / 2.0, 0.0, 1.0)),
        star_hash11(identity + 7.9));
    float depth_fade = perspective_mode
        ? smoothstep(0.035, 0.13, depth) *
            (1.0 - smoothstep(0.91, 0.995, depth))
        : 1.0;
    if (occupancy > 0.5 && depth_fade > 0.001) {
        vec2 star_pixel = star_uv * resolution;
        vec2 pixel = screen_uv * resolution;
        vec2 delta = pixel - star_pixel;
        float radius = size_scale * mix(0.52, 2.35, near_factor) *
            mix(0.72, 1.38, random_value.y);
        float point_distance = length(delta);
        float core = 1.0 - smoothstep(
            radius * 0.12, radius, point_distance);
        float halo = 1.0 - smoothstep(
            radius * 0.6, radius * 3.7, point_distance);
        halo *= halo * 0.34;

        vec2 tail_pixel = star_pixel - motion_direction * trail_pixels;
        float trail_position;
        float trail_distance = star_segment_distance(
            pixel, star_pixel, tail_pixel, trail_position);
        float trail = 1.0 - smoothstep(
            radius * 0.28, radius * mix(0.78, 1.16, trail_position),
            trail_distance);
        trail *= pow(1.0 - trail_position, 0.72) *
            smoothstep(1.2, 8.0, trail_pixels);

        float flare_horizontal =
            (1.0 - smoothstep(radius * 0.18, radius * 0.52,
                abs(delta.y))) *
            (1.0 - smoothstep(radius * 0.8, radius * 4.8,
                abs(delta.x)));
        float flare_vertical =
            (1.0 - smoothstep(radius * 0.18, radius * 0.52,
                abs(delta.x))) *
            (1.0 - smoothstep(radius * 0.8, radius * 3.2,
                abs(delta.y)));
        float flare = (flare_horizontal + flare_vertical) *
            0.16 * near_factor;

        float twinkle_epoch = floor(
            star_time * mix(2.0, 5.0, random_value.x));
        float twinkle_value = mix(0.76, 1.0,
            star_hash11(identity + twinkle_epoch * 11.31));
        float twinkle = mix(1.0, twinkle_value,
            star_twinkle * mix(0.85, 0.18, near_factor));
        float light = (core + halo + trail * 0.78 + flare) *
            depth_fade * twinkle;

        float color_seed = star_hash11(identity + 31.7);
        vec3 star_color = star_tint * mix(0.78, 1.14, color_seed);
        accumulated_color += star_color * light;
        accumulated_light += light;
    }
}

vec2 centered = (screen_uv - vec2(0.53, 0.48)) * vec2(aspect, 1.0);
float cloud_one = 1.0 - smoothstep(0.12, 1.08,
    length(vec2(centered.x * 0.50 + centered.y * 0.24, centered.y * 1.7)));
vec2 second_center = centered - vec2(-0.42, 0.22);
float cloud_two = 1.0 - smoothstep(0.08, 0.72,
    length(vec2(second_center.x * 0.72, second_center.y * 2.1)));
float haze = star_nebula * (cloud_one * 0.052 + cloud_two * 0.028);
float vignette = 1.0 - smoothstep(0.34, 1.02,
    length((screen_uv - vec2(0.5)) * vec2(0.82, 1.0)));
vec3 space_color = vec3(0.007, 0.013, 0.032) +
    vec3(0.055, 0.075, 0.15) * haze +
    vec3(0.022, 0.011, 0.052) * cloud_two * star_nebula * 0.8;
float background_alpha = clamp(
    star_darkness * mix(0.72, 1.0, 1.0 - vignette) + haze,
    0.0, 0.96);
float star_alpha = clamp(accumulated_light, 0.0, 1.0);
vec3 star_color = accumulated_color / max(accumulated_light, 0.0001);
star_color = clamp(star_color, vec3(0.0), vec3(1.0));
float output_alpha = 1.0 -
    (1.0 - background_alpha) * (1.0 - star_alpha);
vec3 output_color = space_color * background_alpha +
    star_color * star_alpha * (1.0 - background_alpha);
output_alpha *= star_opacity;
output_color *= star_opacity;
cogl_color_out = vec4(output_color, output_alpha);
`;

export const StarfieldEffect = GObject.registerClass(
class StarfieldEffect extends Shell.GLSLEffect {
    _init(params = {}) {
        super._init(params);

        this._uniforms = {
            darkness: this.get_uniform_location('star_darkness'),
            density: this.get_uniform_location('star_density'),
            mode: this.get_uniform_location('star_mode'),
            monitorOrigin: this.get_uniform_location('star_monitor_origin'),
            monitorSize: this.get_uniform_location('star_monitor_size'),
            nebula: this.get_uniform_location('star_nebula'),
            opacity: this.get_uniform_location('star_opacity'),
            pointer: this.get_uniform_location('star_pointer'),
            resolution: this.get_uniform_location('star_resolution'),
            size: this.get_uniform_location('star_size'),
            speed: this.get_uniform_location('star_speed'),
            streak: this.get_uniform_location('star_streak'),
            tint: this.get_uniform_location('star_tint'),
            time: this.get_uniform_location('star_time'),
            twinkle: this.get_uniform_location('star_twinkle'),
        };
    }

    vfunc_build_pipeline() {
        try {
            this.add_glsl_snippet(
                Cogl.SnippetHook.FRAGMENT,
                SHADER_DECLARATIONS,
                SHADER_CODE,
                true
            );
        } catch (error) {
            this.set_enabled(false);
            notifyRendererFailure(error);
            throw error;
        }
    }

    setResolution(width, height) {
        this.set_uniform_float(this._uniforms.resolution, 2, [width, height]);
    }

    setMonitorGeometry(x, y, width, height) {
        this.set_uniform_float(this._uniforms.monitorOrigin, 2, [x, y]);
        this.set_uniform_float(
            this._uniforms.monitorSize, 2, [width, height]);
    }

    setPointer(x, y) {
        this.set_uniform_float(this._uniforms.pointer, 2, [x, y]);
    }

    setMode(mode) {
        this.set_uniform_float(this._uniforms.mode, 1, [mode]);
    }

    setSpeed(percentage) {
        this.set_uniform_float(this._uniforms.speed, 1, [percentage / 100]);
    }

    setDensity(percentage) {
        this.set_uniform_float(this._uniforms.density, 1, [percentage / 100]);
    }

    setStarSize(percentage) {
        this.set_uniform_float(this._uniforms.size, 1, [percentage / 100]);
    }

    setStarColor(red, green, blue) {
        this.set_uniform_float(this._uniforms.tint, 3, [red, green, blue]);
    }

    setStreakLength(percentage) {
        this.set_uniform_float(this._uniforms.streak, 1, [percentage / 100]);
    }

    setOpacity(percentage) {
        this.set_uniform_float(this._uniforms.opacity, 1, [percentage / 100]);
    }

    setBackgroundDarkness(percentage) {
        this.set_uniform_float(this._uniforms.darkness, 1, [percentage / 100]);
    }

    setTwinkleEnabled(enabled) {
        this.set_uniform_float(this._uniforms.twinkle, 1, [enabled ? 1 : 0]);
    }

    setNebulaEnabled(enabled) {
        this.set_uniform_float(this._uniforms.nebula, 1, [enabled ? 1 : 0]);
    }

    setTime(seconds) {
        this.set_uniform_float(this._uniforms.time, 1, [seconds]);
        this.queue_repaint();
    }
});
