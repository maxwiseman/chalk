# Authoring a Stage presentation

Start with what students need to notice or try. Choose a visual world, composition, type and interaction that make that idea clearer to this class. A single evolving scene can tell a whole story. The starter only handles navigation. Paint your own backgrounds and choose your own colors and type. Let the material determine the pacing and number of slides. Keep words legible from the back of the room, with contrast and clear space for controls. Respect a teacher's requested visual direction.

## Explore the Stage library

Use read_file on references/NAME.jpg for actual opening frames. For a full reference render run node tools/preview/render.mjs references/NAME YOUR_PROJECT/example 1 3 and read the resulting JPEG files. Read the corresponding Blood under references/NAME, especially order.blood, direct.blood and slides/. Study a technique that suits this lesson. Create your own artwork and structure. The examples are independent programs with their own namespaces, assets and camera logic.

- calculus explores derivatives with a hand-drawn road trip, an animated graph and typeset math.
- calculus_forge teaches the same topic using expressive red type, negative space, a flowing shader and interactive plots. Compare how the two introduce the same idea.
- circular follows a camera around a bright tabletop world to make circular motion visible.
- inertia uses a toy truck, an interactive physics playground and a shared world with directed camera transitions.
- kinematics links moving objects with graphs and experiments in motion.
- lensing uses a procedural sky, curved light paths and astronomical imagery to reason about gravity.

## Build in your assigned project

Use bash from /workspace and quoted heredocs (<<'BLOOD') to write Blood 0.0.19 files under projects/YOUR-ID/deck/. Only edit your assigned project. There is no network. Read your deck/deck.blood. Keep the three exports and navigation. State is a @repr(C) @derive(Copy) struct with nav first and plain fixed-size fields. Keep fields in order and append new ones for live updates. Preserve existing slide keys. Use s.nav.fresh() for resets. Time motion using g.dt.

Every project source uses namespace chalk. Define pub fn order() -> Vec<stage.Slide<State>> in a file such as order.blood. Each stage.Slide has a unique stable key, a title and a draw function taking (mut s: State, mut g: stage.Gfx). Use the optional ui callback for native controls and stable control keys. Keep presenter notes, answer keys and private material out of the whole project. Blood uses let even for mutable locals, x.to_f32() for casts, .Some and .None for options, and explicit mut at mutable argument sites. Check the actual SDK signatures and nearby reference code. Use elapsed time, stable keys and Avian for rigid bodies. All presentation assets go to students.

The canvas is g.w wide and 1080 units tall. Consult sdk/gfx.blood for typography, paths, layers and shaders, sdk/native.blood for controls, sdk/anim.blood for motion and sdk/deck.blood for navigation. Use the math, motion and noise packages. For 3D see sdk/scene.blood, mesh.blood and physics.blood. Use +Y up, g.scene or g.scene_card, and submit simulations and bodies before drawing. Include local GLB, PNG, JPEG and WebP assets with relative paths. For typeset math use deck/equations.tex with one name = formula per line. See sdk/latex.blood.

## See the result

Run node tools/see.mjs projects/YOUR-ID to build and play real Blood in the classroom browser. Open the printed JPEG paths with read_file. Use node tools/see.mjs projects/YOUR-ID 2 "Button label" 1 to get a before and after. Read the pictures, including the edges and the navigation overlay. Check labels against the actual data. Arguments after the path are first slide (one-based), exact button label or an empty string, slide count (up to six), and settle time in milliseconds. Check every slide of the last build. Fix visible problems and preview the corrected version. If preview fails, report what you could not see. Never infer a successful visual check from compilation alone.

For compiler diagnostics run node tools/build.mjs projects/YOUR-ID. This probes every slide and checks assets. Limits are 64 slides, 450 KB of Blood and TeX, 24 MiB total inputs and 4 MiB of compiled code. Use only pure Blood and the local SDK at presentation time. Do not fabricate build results or upload binaries.
