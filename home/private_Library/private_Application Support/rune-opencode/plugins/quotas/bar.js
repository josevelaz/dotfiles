const ui = require("@opencode/ui");

const FILL = Object.freeze({ normal: "surface-inverse", warning: "status-warning", danger: "status-danger" });
const GAP = Object.freeze({ reserve: "status-success", deficit: "status-danger-bg" });
const MARKER_FILL = Object.freeze({ reserve: "text-strong", deficit: "status-danger", "on-pace": "text-strong" });
const PACE_TEXT = Object.freeze({ reserve: "status-success", deficit: "status-danger-strong", "on-pace": "text-weaker" });
const TRACK = "surface-3";
const MARKER_WIDTH = 2;
const MARKER_OVERHANG = 3;

function piece(key, grow, fill, height) {
    return ui.box({ key, h: height, grow, fill });
}

function half(key, grow, height, corners, pieces) {
    return ui.row({ key, grow, h: height, corners, clip: true, fill: TRACK }, pieces);
}

function frame(width, height, label, children) {
    return ui.row(
        { key: "pace-bar", w: width, h: height + MARKER_OVERHANG * 2, align: "center", role: label ? "img" : "none", label },
        children
    );
}

function paceBar(options) {
    const { left, level, pace, width, height, label } = options;
    const radius = height / 2;
    const fill = FILL[level];
    if (pace == null || left <= 0) {
        return frame(width, height, label, [
            half("track", 1, height, [radius, radius, radius, radius], [
                piece("fill", left, fill, height),
                piece("rest", 100 - left, TRACK, height),
            ]),
        ]);
    }
    const expectedLeft = pace.expectedLeft;
    const gap = pace.status === "on-pace" ? null : GAP[pace.status];
    const before = [];
    const after = [];
    if (left >= expectedLeft) {
        before.push(piece("fill", 1, fill, height));
        after.push(piece("gap", left - expectedLeft, gap ?? fill, height), piece("rest", 100 - left, TRACK, height));
    } else {
        before.push(piece("fill", left, fill, height), piece("gap", expectedLeft - left, gap ?? TRACK, height));
        after.push(piece("rest", 1, TRACK, height));
    }
    return frame(width, height, label, [
        half("before", expectedLeft, height, [radius, 0, 0, radius], before),
        ui.box({
            key: "marker",
            w: MARKER_WIDTH,
            h: height + MARKER_OVERHANG * 2,
            radius: MARKER_WIDTH / 2,
            fill: MARKER_FILL[pace.status],
        }),
        half("after", 100 - expectedLeft, height, [0, radius, radius, 0], after),
    ]);
}

function paceTextColor(pace) {
    return PACE_TEXT[pace.status];
}

module.exports = { paceBar, paceTextColor };