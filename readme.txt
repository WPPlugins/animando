=== Animando – The Block Animator ===
Contributors:      pdropt
Tags:              animation, animate on scroll, hover effect, keyframes, gutenberg
Requires at least: 6.7
Tested up to:      7.2
Requires PHP:      7.4
Stable tag:        1.0.6
License:           GPL-2.0-or-later
License URI:       https://www.gnu.org/licenses/gpl-2.0.html

Animate any block without code: on load or scroll into view, hover and click effects, 18 presets or your own keyframes, several animations per block.

== Description ==

Animate your pages without writing code. Animando adds a sidebar to the block editor where you can give any block one or more animations: pick one of 18 ready-made presets or make your own using keyframes.

= Several animations on one block =

* **One block, many animations:** a block can have an entrance, and one or more hover and click animations triggered by different blocks, each with its own trigger, timing and repeat.
* **Fluid motion:** an animation can start from where the block's last animation left it, instead of jumping back to its starting position. A click can move a block, a second click can move it on from there, and a hover can play from wherever the block is: one continuous movement, not separate jumps.
* **When animations meet:** choose whether a new trigger waits for the running animation to finish or starts at once.

= Presets or your own keyframes =

* **Presets:** 18 ready-made animations (fade, slide, zoom, flip, bounce, rotate, spin, pulse, shake). Adjust their duration, delay, easing and distance in the Presets tab. Administrators can save their own presets ("My presets") and hide the ones they don't use.
* **Keyframes:** build your own animations in the Keyframes tab: position (%, px or viewport), scale, rotation (also 3D), opacity and blur, with duration, delay and easing for each keyframe. "Edit as keyframes" turns a preset into keyframes you can adjust.
* **Both, side by side:** each animation keeps a preset and keyframes; one click chooses which one plays on the site.

= Triggers =

* **On page load**, or only **when the block scrolls into view** (animate on scroll). The animation plays once the block enters the screen; it isn't tied to the scroll position.
* **On click** and **on hover**, on the block itself or on another element (by its CSS class): a button can animate an image, for example.
* **Repeat:** up to 10 times or endlessly, back and forth, with a pause between repeats. A hover animation can keep repeating while the pointer is over the block.
* **Starting point:** start from the block's normal position, from custom values, or from where its last animation left it.

= Made for the block editor =

* **Preview** every animation in the editor, and pause a block's animations on the site with one switch.
* Animations are stored in the block itself: they are saved with the post, follow undo/redo and revisions, and work inside synced patterns, template parts and query loops.
* The animation script loads only on pages that have animated blocks.

= Your site, your rules =

* **Devices:** play animations on desktop, tablet and mobile, or only on some of them (by screen width).
* **Touch screens:** a tap can play a block's hover animation, or hover animations can be turned off on touch screens.
* **Clean removal:** find and remove all animations from your content in one step, or have them removed when you uninstall the plugin. Off by default: your animations stay if you delete and reinstall.

= Compatibility =

Animando is tested with the core WordPress blocks and with the blocks of Otter Blocks, Kadence Blocks, Spectra, CoBlocks, GenerateBlocks and Essential Blocks. Settings › Animando shows each block type's status from the latest tests (compatible, limited, incompatible or not tested yet) with a short note, and lets you choose which block types can be animated and which triggers each one offers.

Blocks that react to clicks or hovers themselves (accordions, tabs, sliders, maps) start without that trigger, so two animations never fight over the same click. If a block also has an animation from another plugin, the editor warns you and, for known plugins, says where to turn it off.

Animando animates blocks made in the block editor. It doesn't animate page-builder widgets (for example Elementor's).

= Accessibility =

Visitors whose system asks for reduced motion see every block in its normal place, without animation. If the animation script can't run (blocked, failed to load), blocks also stay in their normal place: content is never left hidden.

= Privacy =

Animando collects no data, sets no cookies and makes no requests to external services. Everything it needs ships with the plugin.

= Like Animando? =

A review on WordPress.org helps other people find it, and shows what to improve.

= Credits =

Animando includes third-party code, each under its own licence (full texts in `THIRD-PARTY-LICENSES.txt`):

* [Motion](https://motion.dev) (the animation engine): MIT. Copyright (c) 2024 Motion B.V.
* [@wordpress/icons](https://github.com/WordPress/gutenberg): GPL-2.0-or-later.
* [react-icons](https://github.com/react-icons/react-icons): MIT. Copyright 2018 kamijin_fanta.
* [Tabler Icons](https://github.com/tabler/tabler-icons), through react-icons and in the Settings page: MIT. Copyright (c) 2020-2026 Paweł Kuna.

The MIT licence of Motion, react-icons and Tabler Icons:

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

= Source code and build =

The scripts and styles in `build/` are compiled from the human-readable source in `src/`, which ships with the plugin together with `package.json`, `package-lock.json` and `webpack.config.js`. To build them yourself (Node.js 18.12 or later): `npm ci && npm run build`.

== Installation ==

1. Upload the `animando` folder to `/wp-content/plugins/`, or install the zip through Plugins › Add New › Upload.
2. Activate the plugin.
3. In the block editor, open the "Animando" sidebar (the Animando icon in the top bar) and select a block.

Ideally, try the plugin on a staging site first.

== Frequently Asked Questions ==

= How do I add my first animation? =

Open the "Animando" sidebar (the Animando icon in the top bar), select a block, switch the animator on and click "New Animation". Choose a trigger, pick a preset and press Preview. Save the post: the animation plays on the site.

= Which blocks can be animated? =

By default, every core block that passed the tests, and the tested blocks of the supported plugins (Otter Blocks, Kadence Blocks, Spectra, CoBlocks, GenerateBlocks, Essential Blocks) while they're active. Settings › Animando › Blocks lists every block type registered on your site with its tested status; once you save that tab, your choice is kept.

The animation plays on the block's first element. A block with several root elements (some custom blocks) moves only the first one, so wrap it in a Group and animate the Group. A block that prints no element has nothing to animate.

Don't use "Animate on view" for blocks inside a popup: the block can stay at its start when the popup opens, and it stays invisible if it starts from opacity 0.

= What do the icons next to each block in Settings mean? =

Compatibility, from the tests: green = compatible, blue = compatible (see the tip), orange = limited (see the note), red = incompatible, gray = not tested yet. Incompatible blocks are locked; "Allow blocks marked incompatible" unlocks most of them, except a few that can't work at all (the note says why). If a block that wasn't tested misbehaves, put it in a Group and animate the Group.

= What is the difference between the Presets and the Keyframes tab? =

Every animation has both. Presets gives a ready-made animation with a few options; Keyframes lets you set every step yourself. Clicking a tab only shows it; "Use this one" chooses the tab that plays on the site ("● Plays on the site"), so you can compare both without losing either. "Edit as keyframes" copies the preset into the Keyframes tab to adjust it.

= Can a block have more than one animation? =

Yes: for example an entrance, a hover and a click animation, each with its own trigger and timing. With "Last animation" ticked under "Start from…", each one continues from where the block is, for one fluid movement.

= What happens when an animation is triggered while another one plays? =

Settings › Animando › General › "When a new animation triggers while one runs". *Let it finish* (the default) ignores the new trigger until the running animation ends; *Start immediately* stops it and starts the new one. Either way, an entrance always plays, and a click takes over from a hover.

= Can an animation repeat? =

Yes, in the Repeat section: a number of repeats (up to 10) or ∞ (endless, for page load and for hover while the pointer is over the block), "back and forth", and a pause between repeats. A click or hover animation on the same block interrupts an endless one.

= Why can't I add a hover (or click) animation to some blocks? =

Some blocks react to hovers or clicks themselves (accordions, tabs, flip cards). Two animations on the same hover or click would fight, so these blocks start without that trigger; the info tip next to the block in Settings says why. You can turn it back on in Settings › Animando (Load / Click / Hover next to each block). Blocks from other plugins that bring their own script for the site, or use WordPress' Interactivity API, start without Click; the info tip says that default is "inferred from the block’s own scripts, not tested".

= Do hover animations play on phones and tablets? =

By default, a tap plays a block's hover animation, unless the block also has a click animation: then the tap plays only the click. On blocks whose Click trigger is off in Settings (they use taps themselves), a tap doesn't play the hover animation. In Settings › Animando › General, "Hover animations on touch screens: Off" turns hover animations off on touch screens; load and click animations still play. An animation that repeats while the pointer is over the block plays one cycle per tap.

= Can I turn animations off on mobile? =

Yes: Settings › Animando › General › "Play animations on": Desktop, Tablet and Mobile, by screen width. On a device that's off, blocks stay in their normal place.

= Can I use Animando together with another animation plugin on the same block? =

No: two animation systems can't move the same element. The editor warns when a block also has another plugin's animation and, for known plugins, says where to turn it off. Remove one of them, or put the block in a Group and animate the Group.

= Does it work with Elementor or other page builders? =

Animando animates blocks made in the block editor, not page-builder widgets. On a site that uses a page builder, posts and pages written in the block editor animate as usual: this was tested with Elementor and its Hello Elementor theme. A page built with Elementor is made of Elementor widgets, so there's nothing for Animando to animate there. With a classic or page-builder theme, choose *Whole page* under "Prevent scrollbars caused by animations".

= Does it work with classic themes? =

Yes. Animations work with any theme that shows block content. With a classic theme, choose *Whole page* under "Prevent scrollbars caused by animations".

= A block animated from outside the screen adds a horizontal scrollbar =

Settings › Animando › "Prevent scrollbars caused by animations". The default, *Content area*, works with block themes. With a classic or page-builder theme, choose *Whole page*. Themes and page builders can add their own full-width section blocks with the `block_animator_clip_containers` filter.

= Will it slow down my site? =

The animation script loads only on pages that contain an animated block; other pages get only a few lines of inline CSS and a one-line script. Animations move blocks with transforms and opacity, which browsers draw without recalculating the page layout.

= Does it affect SEO? =

Your content stays in the page's HTML exactly as you wrote it; animations only change how blocks appear. Moving a block with a transform doesn't count as a layout shift.

= My animations don't play with a caching or optimisation plugin =

Optimisation plugins that delay JavaScript until the visitor interacts with the page also delay Animando, so load animations don't play (blocks then show in their normal place after a second). Exclude Animando's script (`animando/build/frontend.js`) from "delay JavaScript". Combining or deferring scripts is fine.

= Do animations work on translated pages? =

Animations are stored in the block, so plugins that copy a page's blocks into its translation copy the animations too.

= How do I turn off all animations without losing them? =

Settings › Animando › "Disable Animando". Nothing plays on the site; your animations and settings are kept.

= What happens if I edit a page while Animando is deactivated? =

The page's animations are removed when you save it. WordPress keeps only the block settings of active plugins, so a block you change while Animando is off loses its animation. Activate Animando before editing animated pages.

= How do I remove all animations from my site? =

Settings › Animando › Advanced › "Remove all animations": "Find animations" lists the published pages that have animations, and sums up the drafts, patterns and templates; then "Remove all animations" takes them out of all of them. Each changed post is saved as a new revision, so you can restore it; nothing else in the content changes. On large sites, run `wp animando cleanup` (add `--dry-run` to only list) from WP-CLI.

= What is removed when I uninstall the plugin? =

Nothing, unless you turn on "Delete all animation data when the plugin is uninstalled" in Settings › Animando › Advanced. Off (the default), your animations, settings and saved presets stay, so deleting and reinstalling the plugin keeps your site as it was; without the plugin, the animations in your content are ignored. On, uninstalling removes all of them: the animations from your content (each changed post saved as a revision), the settings, your saved presets and the `uploads/block-animator` folder.

= Is there a Pro version? =

Not at the moment. Everything described on this page is free.

= Where can I report a bug or ask for a feature? =

In the plugin's support forum on WordPress.org. Please include your WordPress version, your theme, the block and what you expected to happen.

= Which filters can block plugins and themes use? =

These filter names are stable. Add the filters when your plugin or theme loads (Animando may read them early, and some once per request). Each one receives the built-in list and returns it with your additions.

* `block_animator_block_status`: the compatibility status and note that Settings shows for each block type. It's an array of block name => `[ 'status' => …, 'note' => … ]`; the status is one of `compatible`, `suggestion`, `limited`, `incompatible` (locked unless "Allow blocks marked incompatible" is on) or `untested`, and the note is optional. Example: `$all['my-plugin/slider'] = [ 'status' => 'limited', 'note' => 'Hover only on the arrows.' ];`
* `block_animator_default_block_triggers`: the triggers a block type offers by default, for blocks that react to clicks or hovers themselves. It's an array of block name => a list of `load`, `click` and `hover`. Example: `$defaults['my-plugin/tabs'] = [ 'load', 'hover' ];` The admin can still change them in Settings. A block you name here is never given an inferred default.
* `block_animator_other_animation_classes`: class names (a name ending with `-` matches as a prefix) that another animation system puts on a block, so the editor warns that both can't animate the same block. Example: `$classes[] = 'my-anim-';`
* `block_animator_other_animation_attributes`: the same for attributes on the block's element, e.g. `data-aos`. Example: `$attributes[] = 'data-my-anim';`
* `block_animator_other_animation_block_attributes`: block attributes in which another animation system keeps a block's animation, for systems that print their markup only on the site. A name can be a dotted path into an object attribute. A block whose value isn't empty or "none" gets the same warning. Example: `$attributes[] = 'myAnimation';` or `$attributes[] = 'animationData.style';`
* `block_animator_clip_containers`: full-width section blocks of your theme or page builder, for "Prevent scrollbars caused by animations". Example: `$containers[] = 'my-theme/section';`

== Screenshots ==

1. Open Animando from the editor's toolbar and create an animation: choose its trigger (on load, click or hover) and give it a name.
2. Pick one of 18 presets and adjust its duration, delay and easing. Some presets also let you set their distance.
3. Build your own animation in the Keyframes tab: animate the block's position, rotation (also 3D), size, opacity and blur.
4. Set where the block starts from, or start from where its last animation left it, for one continuous movement.
5. Set rules for all animations: whether a new animation waits for the running one to finish, which devices play animations, hover on touch screens, and more.
6. Choose which block types can be animated and which triggers each one offers, with each block's tested status.
7. Choose which presets the editor offers: hide built-in presets, and rename or delete your own.
8. Find animations and remove them from one page or from the whole site, and choose whether uninstalling deletes all animation data.

== Changelog ==

= 1.0.6 =
* Fixed: clicking Preview again just after a preview ended could stop the new preview at the first keyframe.

= 1.0.5 =
* Fixed: with the List View open, Preview played in the list instead of on the block.

= 1.0.4 =
* Updated the animation engine (Motion 14.14) and the editor's libraries. No changes to settings or saved animations.

= 1.0.3 =
* Tested with WordPress 7.2.

= 1.0.2 =
* The plugin is now called Animando – The Block Animator. Settings and animations are kept.

= 1.0.1 =
* Additional plugin content: screenshots, an updated description and an installation tip.
* The author name is now shown as Pedro.

= 1.0.0 =
* The first public release.
