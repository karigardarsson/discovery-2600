# Behringer 2600 Patch Compiler

Open `index.html` in a browser. The workbench runs from disk and needs no install, account, server, MIDI connection or network access. Keep the HTML, CSS and JavaScript files together.

## Tungumál / Language

[Opna 2600 Lab.html](<Opna 2600 Lab.html>) opnar Tilraunastofuna á íslensku. [Open Discovery Lab.html](<Open Discovery Lab.html>) opnar ensku útgáfuna. Tungumálaval efst í Lab opnar hinn valkostinn í nýjum flipa. Vistuð patch og JSON-skrár nota sama snið á báðum tungumálum. Tækjanöfn, jack-merki og rituð gildi á framhliðum fylgja merkingunum á tækjunum.

Both launchers use the same offline application and patch format. The separate Patch Compiler editor and Modulation Playground keep their English interfaces.

## 2600 Discovery Lab

[Open Discovery Lab.html](<Open Discovery Lab.html>) starts an experiment in your browser. If you already have a patch open in the compiler, click **Discovery Lab** in the toolbar to explore that setup. The lab runs offline. All cable and fader changes happen by hand on your 2600.

### First experiment

1. Open **Panel setup** for **A note that won’t let go**. Follow the fader and switch targets, then play a short MIDI note on the 2600’s receive channel. Leave a gap so you can hear where the note ends. This setup uses zero patch cables.
2. Choose **Open the direct filter path**. Raise the **VCF** fader in the **Mixer / Reverb** section from 0% to about 18%. Play the same note. Listen for a steady tone after the envelope closes.
3. Choose **Starting setup** and return that Mixer fader to zero. Open **Follow the signal** to see how the direct filter branch differs from the route through the VCA. To keep exploring from either version, choose **Continue this setup**.

### Choose where to go next

- Pick a card from **Experiments** or use **Surprise me** to jump to another one. The sketch changes with A/B and illustrates the expected behavior. In B, **Show A** overlays the starting sketch as a faint dashed trace on the same axes. The panel detail beside the instructions highlights the fader or both jacks. Returning to A shows the reverse move. Select a connection beneath it to find the relevant jack. **Borrow another waveform** uses one cable to replace VCO 3’s factory saw feed to the filter with its triangle. **Take the motion out** uses Safari’s Crosscurrent to hear what happens when one fader removes two alternating modulation sources.
- **Continue my patch** follows the current compiler patch, a Safari setup, a checkpoint, or a patch loaded with **Import JSON**. To capture the patch on your synth, choose **Record a new patch**, enter the cable connections and settings you know, then reopen **Discovery Lab**. **Show this change** gives you one physical adjustment and a listening cue. **Restore the starting settings** shows the original setup again.
- **Understand** lets you pick a panel section and inspect its jacks, factory feeds, and recorded connections. A factory feed, also called a normal, carries a signal with the input jack empty. Try **VCF** and its **AUDIO · VCO 3 /|** input to see where the saw comes from and what a plug does to that route. **Find it on the panel** under an experiment’s **Why it happens** jumps straight to the relevant jack.

### Ask the Patch guide

**Build a request** is available in every Discovery Lab view. Combine waveforms, movement and space, or open **Tested examples** to fill the builder with a starting point you can change. **More combinations** contains envelopes, stepped motion and oscillator tricks. **Ask the guide** takes the request to the existing preview for cable and panel validation. Hover or tab to a movement or envelope chip for a short listening tip. On touch, the tip appears when you tap the chip. The **?** beside a dropdown explains its choices. If a combination needs another part, the builder offers a way to add it before you ask.

Open **Patch guide** under **Experiments**. Choose a sound such as **A sound with a tail** or **Several layers of movement**. The layered starting point combines two slightly detuned oscillators, pulse-width modulation, a filter sweep and reverb. You can also type a request such as `LFO + reverb` or `LFO á síuna og reverb`. The guide asks what should move when the destination is unclear. It understands common patch terms and a few Icelandic phrases.

Choose **Use patch and show setup** to load the proposal and see the cable map and panel settings. The guide uses Patch Compiler and the local 2600 model. It shows any modeled warnings before loading the patch. Try the suggested one-control comparison and use **Save this setup** or **Copy patch card** if you want to keep it.

In **Panel setup**, open **Show both ends** on a cable for a small **From → To** panel card. It gives the exact jack labels and highlights sockets in the rows the lab can draw. **Find source** or **Find destination** jumps to that jack in **Understand** with the same cable card. Follow the other end or use **Back** to return to the same setup. The **?** beside panel controls explains what to listen for when you move them.

### Play the 2600 with a Korg SQ-1

Open **SQ‑1** from the Lab navigation. **The missing beat** compares a silent step with a skipped step. **A riff with an accent row** keeps the notes on A and uses B for filter cutoff. **Two waves, one clock** lets SQ‑1 SYNC OUT set the pace of the 2600's electronic switch. Each card has a starting setup, a change to compare and a listening cue. Open **Set it up on both devices** for the cables or **Explore SQ‑1 modes and jacks** to compare the eight modes and look up a jack.

Open **SQ‑1 Pattern guide** to combine notes, pacing, rests and filter accents, or type a short request such as “hægan bassa með stutt gate og sterkar áherslur”. Choose **Open in step editor** to explore the suggestion, then **Use this setup** to load it. The starting and change examples remain available for comparison. Requests such as “CV Slide” or “Random” take you to the relevant mode explanation.

Click a step to edit its knob position, gate, skip and slide flags. The grid records the intended settings. Match them by hand on the SQ‑1 and use STEP JUMP to tune note steps by ear. Choose **Use this setup** to apply the pattern to the current Lab session and reveal the 2600 settings. **Save this setup**, **Export JSON** and **Copy patch card** include the applied SQ‑1 pattern. The first two can restore it in the Lab. An SQ‑1 guide uses an existing 2600 voice, and applying the pattern again after a 2600 panel edit keeps the loaded patch settings.

The mode and voltage descriptions come from the manufacturers. Software checks cover the modeled 2600 routes. Confirm physical timing, knob positions and audible comparisons on the two devices. [Korg SQ‑1 manual and FAQ](https://www.korg.com/us/support/download/product/0/436/) · [Behringer 2600 Quick Start Guide](https://heliart.ee/static/custom/File/Tooteinfo/quick_start/Behringer-2600_QSG_EN.pdf)

### Bring in UNO Synth PRO X

Open **UNO PRO X** and pick one of the ten setups. **One riff, a new voice** takes SQ‑1 notes over DIN MIDI. **Let B paint the accents** and **Put echoes on the offbeats** use SQ‑1 row B as a second control signal. **Two synths, one phrase** uses UNO DIN Soft Thru to play the 2600 on the same channel. Other cards send an UNO LFO or envelope to 2600 cutoff, process audio in either direction, or explore the UNO's filters and parameter sequencer on their own.

The setup shows both cable ends, labels any UNO matrix route, and gives one A/B change to listen for. **Use this setup** loads the documentation snapshot. Enter the UNO preset reference and MIDI channel if relevant. **Save this setup**, **Copy patch card** and JSON import/export carry the UNO card and its selected comparison. The Lab doesn't read the panel or send presets, MIDI or CV.

**Check a cable** compares the listed outputs and inputs. The UNO CV/GATE inputs have a documented 5 V maximum. The SQ‑1 and 2600 positive gate outputs listed in the checker are 10 V. Use the recipe's DIN MIDI or range-limited CV route for those connections. For audio comparisons use one direction at a time, with the source output and monitoring low when you start. The 2600 analyzer models the patches that include the 2600. UNO routing and controls come from IK's user manual and await listening on the hardware. [UNO Synth PRO X User Manual, §§ 2.1, 3.4–3.7, 4.2, 4.4 and 6](https://cvp.com/pdf/uno_synth_pro_x_user_manual.pdf) · [Korg SQ‑1 specifications](https://www.korg.com/uk/products/dj/sq_1/specifications.php)

### Keep a discovery

Add an optional listening note and choose **Save this setup**. Click the checkpoint’s name to bring its patch back into the lab, then match the physical panel to it. Checkpoints are stored in the current browser. If local storage is unavailable, the lab keeps them for the current session. **Export JSON** gives you a portable copy of the patch settings and cables. To paste a readable patch into a chat, choose **Copy patch card**. The card includes cables, panel settings and the note currently in the text field. If that field is blank, it uses the note from the active saved or recalled checkpoint.

The lab reuses Patch Compiler’s analyzer and cable map and Patch Safari’s fader display. Offline tests checked the modeled routes and checkpoint recovery after a browser reload. Fader positions are starting points, and the listening cues describe what to try on the physical 2600. The panel locator follows the manufacturer’s guide. [Behringer Quick Start Guide and patch sheet](https://heliart.ee/static/custom/File/Tooteinfo/quick_start/Behringer-2600_QSG_EN.pdf)

## Patch Safari

Choose one of the five patches at the top. Start with the reset instructions under **Fader positions**, then use the numbered cable map and the fader targets grouped by panel section. **Tune by ear** gives each patch’s oscillator relationships and **Play** suggests a phrase or gesture to try. The patches use MIDI notes through your 2600’s configured channel.

Try the variations once you have the base sound set up. They share its cabling, and switching variations lists only the faders and switches to move. **Edit in compiler** opens that setup for further changes. Export or print any selected version. Fader values were checked against the modeled panel and are starting positions. All Safari patches and variations await hardware audition.

Original recipes and their performance notes live in `safari.js`. They use the same documented normals, signal analyzer, and version 1 patch format as the compiler. The Electronic Switch patch uses the internal S/H clock to alternate the A and B inputs at its C jack. [Behringer 2600 Quick Start Guide](https://mediadl.musictribe.com/media/PLM/data/docs/P0DNJ/2600_QSG_EN.pdf)

## WAV → Physical patch

Open **WAV → Patch** in the workbench. Select a reference WAV, choose the region and channel, set a cable limit, and choose **Analyze and rank**. Start with an isolated note, hit or phrase with some silence at both ends. Analysis accepts 0.12–8 seconds from a larger little-endian RIFF WAV under 128 MiB. Supported formats include 8-, 16-, 24- and 32-bit integer PCM, 32- and 64-bit IEEE float, and their extensible PCM/float subtypes. Files and take measurements stay in the browser. Playback uses the original file, while analysis uses the selected channel. Auto chooses the strongest channel so stereo cancellation cannot erase the analysis signal.

The reference view shows normalized level, pitch, and spectral shape over time. It also reports pitch reliability, harmonics, off-harmonic peaks, attack and tail, periodic motion, abrupt changes, and event landmarks. Observations such as periodic even-harmonic change or off-harmonic energy can have several causes. The workbench shows alternative mechanisms instead of assigning a modulation source from a spectrum alone.

A continuous excerpt can come from a held note. For that case, the search offers free-running and MIDI-gated patches. Open a ranked candidate to get the existing cable map, full panel settings, normalled routes and listening instructions. Set those controls by hand. Play the note or phrase separately with the timing of the reference. A measured pitch guide is provided when there is a sufficiently clear fundamental. For a fixed-interval approximation, tune each sounding oscillator to the reported partial family at the same held note. The voices then share one performance, filter and envelope.

### Refine with a recording

1. Record the physical 2600 with the candidate or edited patch open in the workbench. Use the same notes and roughly the same gate lengths and recording chain.
2. Select the capture under **Compare a 2600 take**. Inspect the plotted shapes and measured penalty. Compare a representative excerpt from each recording. Obvious pitch and event mismatches are flagged before suggesting a fader.
3. If the measurements point to an audible control, **Open one-control trial** loads a copy with one small fader change. Apply that change at the instrument and repeat the capture. All imported takes for the same reference excerpt remain ranked for the current browser session. **Restore recorded patch** recovers a take's control snapshot. Export the patch JSON to preserve it between sessions.

### What is ranked

The existing compiler allocates oscillator, FM, PWM, VCF, VCA, and S/H routes. The analyzer checks available output paths, occupied jacks, normals, conflicts and loops before a candidate is ranked. The search evaluates static waveforms, gated and free-running envelopes, periodic and stepped modulation, transient pitch envelopes, layerings, ring modulation, audio-rate FM and hard sync when the analysis provides relevant evidence. A small coordinate search varies oscillator pulse width, cutoff, resonance, FM depth or voice balance where applicable.

The ranking uses a proxy that combines harmonic distributions, approximate filter response, envelope contours, pitch evolution, and timbre and level movement, with a small cost for more cables and stronger modeling assumptions. It ranks plausible mechanisms and fader starting positions. It has no calibrated map from individual analog faders to Hz, volts or seconds. Proxy penalties and measured take penalties are separate objectives. Neither is a percentage match. The measured comparison uses both recordings, independently normalized levels, overlapping frequency bands and aligned shapes of their longest active events. It can distinguish the feature changes of an A/B trial, while final sound quality is a listening judgment.

A single 2600 patch cannot replay a recording or reproduce independently articulated voices, arbitrary stereo effects, or changing sample content. Strong stereo differences, overlapping harmonic families, possible overload, weak pitch and incomplete envelope edges appear in the fidelity panel. The overlap detector has limited power for sparse spectra and closely related notes. Analog nonlinearities, sustained noise, recording processing and modulation can produce similar measurements, so one figure cannot identify the original circuit. No hardware recordings were supplied for the implementation. Fixture measurements and browser tests establish software behavior.

### Engineering references

- The short-time pitch estimate uses a YIN-style normalized difference with interpolated periods over roughly 42–1,750 Hz. The code adds independent spectral comb evidence so a shared subharmonic does not automatically become a tuning target. [de Cheveigné and Kawahara, YIN](https://www.ee.columbia.edu/~dpwe/e6820/papers/deChevK02-yin.pdf)
- Event landmarks use short-time level. Changes in band energy, pitch and relative harmonic energy are tracked separately to describe movement. [Bello et al., A Tutorial on Onset Detection in Music Signals](https://www.iro.umontreal.ca/~pift6080/H09/documents/papers/bello_onset_tutorial.pdf)
- A trained inverse model or a circuit renderer would need a suitable paired recording corpus or analog parameter calibration. The calibrated data were absent, so the design uses graph-constrained hypotheses and a separate real-recording feedback loop. [Barkan et al., InverSynth II](https://zenodo.org/record/10265371/files/000076.pdf) · [Hayes et al., Audio synthesizer inversion in symmetric parameter spaces](https://arxiv.org/abs/2506.07199)
- WAV subtype handling follows the RIFF extensible format. [Microsoft WAVEFORMATEXTENSIBLE](https://learn.microsoft.com/en-us/windows/win32/api/mmreg/ns-mmreg-waveformatextensible)

## Working at the instrument

1. Enter a sound description or choose an example. **Compile** searches the available oscillator assignments and jacks under the cable budget. Select an alternative to change the oscillator assignment or cable count.
2. Follow the numbered **Cable map** and the adjacent cable list. The labels identify the section and jack, while the diagram groups sources and destinations. Set the panel from the **Panel settings** list. Fader positions are approximate starting points and coarse frequency settings need tuning by ear.
3. Open **Signal analysis** to follow the audible audio paths and their control dependencies. Choose the jack you are listening to. With the default **Main L / R**, the selected output paths include PAN, reverb and direct inputs.
4. Use **New patch** to enter a patch by hand. Choose the performance source, record the positions you know and add one cable at a time. Unrecorded settings remain unknown. For an external CV or clock, declare its source type and voltage range under the cable editor.
5. Save settings and cabling with **Export JSON**, revisit them with **Import JSON**, or use **Print** for a panel-side reference. Mark a baseline before loading another patch to get the cable, setting and normal changes for the switch.

The workbench documents manual patching. It does not talk to the synth, recall panel settings, read cable positions or send MIDI. In a MIDI-played patch, send notes through the 2600's supported MIDI input from your controller or sequencer.

## Descriptions to try

- Dark resonant saw bass pluck with a filter envelope.
- Slow gentle PWM pulse pad with reverb.
- Bright saw drone with stepped random cutoff.
- Metallic sine lead with gentle audio-rate FM.
- Triangle lead with smoothed stepped pitch and cutoff.
- Saw lead with stepped pitch and clock on notes.
- Ring mod lead with smoothed random pitch blended with square LFO.
- Noise percussion with steep filter envelope and S/H clock envelopes.

Descriptions use a bounded musical vocabulary. The parser reports unsupported words and conflicting combinations. The matching stage allocates tone sources and modulation destinations across the available jacks, prioritizes factory normals, reserves input sockets, and accounts for the extra cable needed to feed the single four-way MULT. It proposes only assignments with a traceable modeled output path, all requested routes present and no detected active feedback. The analyzer can inspect feedback patches entered by hand. The compiler searches this intent grammar and the modeled hardware resources, so a failed search does not rule out every possible hand patch.

The first example needs no cables. The VCO 3 saw is already present on a VCF AUDIO fader, the ADSR already feeds a VCF CONTROL fader and the VCA exponential input, and the VCA already feeds the Mixer. The Mixer VCF bypass fader is down so the VCA controls the full dry note. The ring modulation example needs four cables. S/H and the dedicated square LFO enter the top inverter, then the inverted sum passes through Lag into VCO 2 FM. The ring multiplier changes timbre as that oscillator's frequency varies. Unpatched ring inputs use VCO 1 saw and VCO 2 sine.

## Hardware model and source evidence

- The main profile targets Behringer **0718-AAI**. The core inventory is built from the Behringer Quick Start Guide's panel drawings, normal labels, controls 1–90 and specifications. The standard model has digital spring-style reverb. The Blue Marvin and Gray Meanie have mechanical spring reverb. Their variant-specific response has not been verified here. Import accepts this tool's Behringer 2600 JSON schema. For ARP, Korg, or other clones, remap against their own front panels before using any physical instructions. [Behringer 2600](https://www.behringer.com/en/products/0718-AAI) · [Behringer Quick Start Guide](https://mediadl.musictribe.com/media/PLM/data/docs/P0DNJ/QSG_BE_0718-AAI_2600_WW.pdf) · [Blue Marvin](https://www.behringer.com/en/products/0718-ABH) · [Gray Meanie](https://www.behringer.com/en/products/0718-ABZ)
- The model includes the three VCOs, audio/LF and sync settings, 11 pitch inputs and two PWM inputs, the five-channel VCF input mix, cutoff modulation, both 4012/4072 low-pass modes, AR/ADSR, VCA audio and linear/exponential gain control, and the final Mixer and reverb branches. It also includes keyboard CV/gate/trigger, the dedicated LFO, ring modulation, noise, preamp and follower, voltage inversion and lag, the passive MULT, sample-and-hold and both electronic-switch orientations. Endpoint labels use the instrument markings and section context. For locating tightly spaced sockets, see the manufacturer's panel drawing or a blank patch sheet. [Behringer Quick Start Guide](https://mediadl.musictribe.com/media/PLM/data/docs/P0DNJ/QSG_BE_0718-AAI_2600_WW.pdf) · [Behringer 2600 blank patch sheet](https://www.sweetwater.com/sweetcare/media/2021/03/Behringer-2600-blank-patch-sheet.pdf)
- In the graph, an inserted plug normally opens the labelled normal before the destination fader. Turning that fader down silences the replacement and leaves the normal open. The PAN return opens the dry mixer-to-pan route while the reverb branch retains its Mixer feed. For the MULT, all four ports share one passive bus. For electronic switching, A/B to C and C to A/B share the S/H clock and are evaluated as alternate contact states. [Behringer Quick Start Guide, sections 38–46 and 78–90](https://mediadl.musictribe.com/media/PLM/data/docs/P0DNJ/QSG_BE_0718-AAI_2600_WW.pdf)
- The timing checks use the documented lower envelope clock threshold above 6 V, the lower GATE IN and TRIG IN nominal thresholds of 4 V and 5 V, and S/H EXT CLK IN above 3 V. Unknown waveform, pulse width or amplitude remains a verification step. The upper ADSR gate and external lower envelope combinations remain conditional. Selecting S/H clock envelopes and inserting a cable into EXT CLK IN is treated as conditional for the envelope clock branch. The manual's external envelope descriptions do not specify every attack/retrigger interaction. [Behringer Quick Start Guide, sections 16–33 and specifications](https://mediadl.musictribe.com/media/PLM/data/docs/P0DNJ/QSG_BE_0718-AAI_2600_WW.pdf)
- The guide describes external ring inputs as blending with the defaults. The analyzer retains that branch as possible when patched because jack switching has not been established. It marks Mixer post-attenuator tap effects on the internal mix and delayed vibrato as conditional. The compiler avoids these unresolved connections. The guide's LFO shape descriptions conflict, so the dedicated ramp output is identified by its panel symbol. [Behringer Quick Start Guide, sections 38–43, 57–63, 71–74 and specifications](https://mediadl.musictribe.com/media/PLM/data/docs/P0DNJ/QSG_BE_0718-AAI_2600_WW.pdf)
- PWM has a documented nominal sensitivity of 10 duty-cycle points per volt and a published CV range of ±5 V. The pitch helper assumes an effective voltage at a calibrated 1 V/oct input. Neither helper infers volts from a fader position. Filter Hz, envelope times, FM deviation, clipping, switch transients, cancellation and feedback stability depend on circuit and patch conditions. Listening tips therefore describe the expected interaction. The guide gives S/H OUT a maximum of +14 V, so the analyzer flags unmeasured patches from that outlet into inputs with a lower published span. [Behringer 2600 specifications](https://www.behringer.com/en/products/0718-AAI)

## Prior work and implementation choice

The local Behringer 2600 documents folder contained a rack stand guide. The separate synth workspace and the relevant synced project references had no patch compiler under the searched names and terms. The existing chat **Tilkoma Behringer 2600** records Kári's experiments with Digitakt-driven Ring Mod, S/H, LFO, the inverter and Lag. Kári reported taking over the fader changes after hearing the route. That provides user hardware evidence for the earlier musical experiment. The app's reconstructed chain and chosen starting fader positions still await hardware audition.

Sunny Synths already offers computer-side manual patch recording, a cable view and patch sheets. The repository `l3nz/b2600` indexes existing patch books, adaptations and physical setup material. These are useful for documenting sounds and learning the panel. The new workbench adds a shared graph for translating intent, checking constraints and tracing already-entered patches. It uses original source and diagram code. No third-party patch library or panel image is bundled. [Sunny Synths 2600 Patch Mapper](https://www.sunnysynths.com/behringer-2600) · [Behringer 2600 resource index](https://github.com/l3nz/b2600)

A preset catalog gives predictable sounds but cannot allocate jacks for compound requests. Free graph search can find more routes but needs electrical and musical ranking to avoid irrelevant or unstable candidates. A circuit simulator would need transfer curves, calibration data and hardware comparisons beyond the panel documentation. The workbench uses musical rules to specify required interactions and searches concrete hardware assignments. The same graph drives analysis and diagnosis, so a generated patch can be edited like any manually recorded patch.

## Source and verification

- `hardware.js` holds the jack, control, normal and processor inventory.
- `compiler.js` parses intent and allocates the available jacks.
- `analysis.js` resolves the graph, validates electrical and physical constraints that have documented inputs, traces paths, and compares configurations.
- `index.html`, `style.css` and `app.js` implement the local workbench and the original cable diagram.
- `audio-features.js`, `inverse.js` and `inverse-ui.js` implement WAV measurements, constrained ranking, and the take comparison panel. The original routing inventory and analyzer are shared.
- `inverse.test.cjs` uses generated waveform fixtures and WAV encodings to check measurement, ambiguity, search, and take comparison.
- `test.cjs` covers normal breaking, the output chain, clock thresholds, oscillator assignment, passives, feedback, comparison and modulation estimates. Run `node --test test.cjs inverse.test.cjs discovery.test.cjs` in this directory with a Node release that supports `node:test`.

Evidence is manufacturer-documented topology, prior user hardware observations for the earlier experiment, and software validation of this implementation. Generated settings have not been measured or auditioned on a physical 2600. The source and tests are preserved together in this local folder. The hardware manifest and constraint cases are separable contribution candidates for a future project, subject to author and redistribution review.

### Patch format

A patch has `version: 1`, `model: "behringer-2600"`, `settings` keyed by control ID, and `cables` containing `{ "from": "jack.id", "to": "jack.id" }` entries. `drive` can be `midi`, `manual`, `none` or `unknown`. `monitor` optionally names a listen point. Optional `external` entries use an `ext.` ID, a label, a signal type, and a measured or documented `range` in volts or a known `high`. Export a patch from the workbench to see a complete example.


