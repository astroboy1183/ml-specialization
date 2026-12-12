# Interactive figures

Handbook pages get interactive figures without writing JavaScript. Describe the figure in
JSON inside the page, and `handbook/assets/figures.js` draws it:

```html
<div class="pane f3" data-fig="3d">
<script type="application/json">{ ...spec... }</script>
<small>Caption: what the figure shows and what to try.</small>
</div>
```

`data-fig` is `3d` (a surface you can turn), `2d` (a plot) or `net` (a neural network).
Controls (sliders, buttons, readouts) are added automatically from the spec. The caption
always goes last, in `<small>`.

## Formulas

Specs contain formulas as strings, such as `"sum((w*x + b - y)^2) / (2*m)"`.

- Numbers, `+ - * / ^` (power), brackets.
- Names: the axis variables (`x.var`, `y.var`), slider names (`params`), `m` (number of
  data rows), `t` (in curves), `pi`, `e`.
- Functions: `exp log ln log10 sqrt abs sin cos tan tanh min max pow floor round sign
  sigmoid relu clip(v, lo, hi) step` (step(z) is 1 for z ≥ 0, else 0).
- `sum(…)` and `mean(…)` loop over the rows of `"data"`. Inside them a data column's name
  is that row's value. Outside them, data columns can't be used.

Anything else (an unknown name, a stray character) shows an error in the figure instead of
the figure, and the tests fail. Write `-x^2` for −(x²); powers bind tighter than minus.

## 3D surfaces: `data-fig="3d"`

```json
{
  "alt": "3D surface of the cost J(w, b) for three training points",
  "x": {"var": "w", "label": "w", "range": [-1, 3]},
  "y": {"var": "b", "label": "b", "range": [-2, 2]},
  "z": {"label": "J(w,b)", "range": [0, 20]},
  "data": {"x": [1, 2, 3], "y": [1, 2, 3]},
  "surfaces": [{"f": "sum((w*x + b - y)^2) / (2*m)", "levels": [0.1, 0.5, 1, 2, 4, 8, 16]}],
  "floor": true,
  "points": [{"x": 1, "y": 0, "color": "ink", "label": "minimum"}],
  "descent": {"from": [2.6, 1.6], "alpha": 0.15, "steps": 200, "label": "start"}
}
```

| Key | Meaning |
|---|---|
| `alt` | What the figure shows, for screen readers. |
| `x`, `y` | Floor axes: `var` (the name used in formulas), `label`, `range`. |
| `z` | Height axis: `label` and `range`. Values outside the range are flattened onto it. Give a range whenever sliders change the surface, so the scale stays put. |
| `surfaces` | One or more `{f, levels, style, color, opacity}`. `levels` draws contour rings on the surface. `style: "flat"` draws a see-through plane in one colour (for model planes); the default shades by height. Two surfaces in one figure are useful for comparisons, such as a cost with and without regularization. |
| `floor` | `true` also draws the first surface's contour rings on the floor: the contour plot under the bowl. |
| `data` | Columns of equal length, for `sum`/`mean` and for points. |
| `points` | A list of `{x, y, z, color, label, r, stem}`. Without `z` a point sits on the first surface. `stem: "surface"` draws a dashed line from the point to the surface (an error); `"floor"` drops it to the floor. Or `{"data": {"x": "size", "y": "beds", "z": "price"}, "stem": "surface"}` for one point per data row. |
| `curves` | `{x, y, z, t, color, label, dash}`: a curve with x, y as formulas of `t` over `t: [from, to]`. `z` is a formula, `"surface"` (default: drawn on the surface) or `"floor"`. Use for a decision boundary on the floor or a slice through a surface. |
| `descent` | `{from, alpha, steps, label, color, surface}` or a list of them: gradient descent on a surface, with Roll downhill and Reset buttons. The path is computed in the browser. `descentLabel` renames the button. |
| `params` | Sliders: `[{"name": "lam", "label": "λ", "min": 0, "max": 10, "step": 0.1, "value": 1, "digits": 1}]`. Formulas can use the names; the surface redraws as you drag. |
| `readout` | Live values under the figure: `[{"label": "J at w = 1", "f": "...", "digits": 3}]`, formulas of the params. |
| `view` | Starting angle `{"yaw": -0.7, "pitch": 0.6}`. `"views": false` hides the Tilted view / View from above buttons. |
| `N` | Grid size (default 36). Use 8 for a plane, 40 for a bumpy surface. |

Colours are names from the page palette: `acc` (blue, the model), `err` (vermilion, errors and
cost), `ink`, `muted`, `alt` (green, a second series).

## 2D plots: `data-fig="2d"`

A 2D plot is either y against x (curves and data), or the x–y plane of two features (decision
regions, contour maps).

```json
{
  "alt": "The sigmoid curve",
  "x": {"var": "z", "label": "z", "range": [-8, 8]},
  "y": {"label": "g(z)", "range": [-0.1, 1.1]},
  "params": [{"name": "w", "label": "w", "min": -3, "max": 3, "step": 0.1, "value": 1}],
  "curves": [{"f": "sigmoid(w*z)", "label": "g(wz)"}],
  "lines": [{"y": "0.5", "label": "0.5"}],
  "readout": [{"label": "g(2w)", "f": "sigmoid(2*w)", "digits": 3}]
}
```

| Key | Meaning |
|---|---|
| `x`, `y` | Axes: `var`, `label`, `range`. `y.var` matters only for `field`, `contours` and `descent`. |
| `curves` | `{f, color, label, dash, width}`: y = f(x). Or `{x, y, t: [from, to]}` for a curve given by formulas of `t`, such as a circle. Curves with a `label` get a legend. |
| `data`, `points` | As in 3D: `{"data": {"x": "size", "y": "price"}}`. With `"classBy": "y"`, rows whose class is 1 are drawn as crosses (positive) and 0 as circles (negative), the course's convention. Single points: `{x, y, marker: "x" or "o", label, color}`. |
| `residuals` | The index of a curve: draws each data point's error to it as a dashed line. |
| `lines` | `{x: "formula"}` (vertical) or `{y: "formula"}` (horizontal), with `label`, `color`. Formulas can use the params, so a threshold can follow a slider. |
| `field` | `{f, mode, threshold}` over the plane of `x.var` and `y.var`. `mode: "prob"` shades by a probability (blue near 0, vermilion near 1); `"sign"` shades the two sides of `threshold` (default 0). The boundary, where f equals the threshold, is drawn in ink: a decision boundary. |
| `contours` | `{f, levels}`: contour lines of f over the plane, as in a contour plot of a cost. |
| `descent` | Gradient descent on the `contours` function, drawn as a path of steps, with Run and Reset buttons. Use two figures side by side in the text (or one after the other) to compare, such as unscaled and scaled features. |
| `params`, `readout` | As in 3D. |
| `height` | Minimum height in pixels (default 300). |
| `equal` | `true` gives both axes the same scale (set the height from the width), so a circle looks like a circle. Use it for the plane of two features. |

## Neural networks: `data-fig="net"`

```json
{
  "alt": "A network with 2 inputs, 3 hidden units and 1 output",
  "layers": [
    {"label": "x", "units": 2, "names": ["temperature", "duration"], "values": [0.6, 0.4]},
    {"label": "a[1]", "units": 3, "act": "sigmoid"},
    {"label": "a[2]", "units": 1, "act": "sigmoid", "names": ["good roast?"]}
  ],
  "weights": [
    {"W": [[2, -1], [-1.5, 2.5], [1, 1]], "b": [-0.5, 0, -1]},
    {"W": [[2.5, -2, 1.5]], "b": [-0.8]}
  ],
  "inputs": [{"min": 0, "max": 1}, {"min": 0, "max": 1}]
}
```

- `layers`: layer 0 is the input. `units`, `label` (shown under the column), `names` (one per
  unit), `caption` (the line under the label; default input / hidden / output), `act`
  (`sigmoid`, `relu` or `linear`).
- Without `weights` the figure is a labelled diagram, for explaining a network's structure.
- With `weights` (one `{W, b}` per layer after the input, `W[j][i]` = weight from unit i to
  unit j) it computes the activations: each input gets a slider (`inputs` gives their
  ranges), the values appear in the units, edges are blue for positive and vermilion for
  negative weights, and **Next layer** steps through forward propagation one layer at a time.
  A single output unit is thresholded at 0.5 unless `"threshold": false`.

## Step-through figures

For a few figures the order of events is the point: gradient descent taking its steps,
forward propagation layer by layer. Wrap the figure in `<div class="steps">` and follow it
with a list of steps. The page shows one step at a time, with numbered dots and
Previous / Next buttons, and sets the figure to each step's state:

```html
<div class="steps">
<div class="pane f3" data-fig="3d">
<script type="application/json">{ ...spec with "descent"... }</script>
<small>Caption.</small></div>
<ol>
<li data-show='{"k":0}'><b>Where it starts.</b> What the reader sees now, and why.</li>
<li data-show='{"k":5}'><b>The first steps.</b> …</li>
<li data-show='{"k":"all"}'><b>Where it ends.</b> …</li>
</ol>
</div>
```

- Each `<li>` starts with a short title in `<b>` (no maths in the title), then one or two
  sentences. Give at least two steps.
- `data-show` is JSON in single quotes. It can set:
  - `k`: how many descent steps are drawn (a number, or `"all"`); the spec needs `descent`.
    The figure animates forward between steps;
  - `layer`: how far forward propagation has run, from 0 (the input) to the output layer,
    or `"all"`; network figures only;
  - any slider in `params`, by name: `{"lam": 5}`.
- In a step-through, the figure's own Roll downhill / Reset and Next layer buttons are
  hidden: the steps drive it. Sliders and dragging still work.
- Work out every number a step quotes by running Python first.

## Checking a figure

`python -m unittest discover -s tests` parses every spec, checks every formula's names, and
checks that every step-through only sets things its figure has.
Then open the page (`python build/build.py --out site`, serve `site/`) and look at it: the
figure should make its point without the caption, and the caption should say what to try.
