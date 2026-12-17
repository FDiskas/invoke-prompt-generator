# Film Scene Builder

A browser app where a user assembles a Film on a timeline and exports it as one Invoke Community Edition v7 workflow that renders the Film as seamless MiniMax H3 video with sound.

## Film structure

**Film**:
One catalog entry: a complete video with a target duration, a Quality Level and an Aspect Ratio.
_Avoid_: Movie, project, video

**Scene**:
A continuous part of a Film with its own place, Characters and Camera Moves, built by the user on the Timeline. Its description says what happens in it and is the backbone of all its Segment Prompts.
_Avoid_: Shot, clip, sequence

**Segment**:
One uninterrupted clip that MiniMax H3 generates in a single run, at most ~14.4 s; the app derives Segments from Scenes, the user does not create them.
_Avoid_: Chunk, part, clip

**Scene Transition**:
How a Scene joins the previous one in the final Film: seamless (the invisible join used inside a Scene), cut, crossfade or fade through black, with a length for the last two. Invoke's Concatenate Videos node makes it. A cut does not start the Scene from the previous Segment's last frame.
_Avoid_: Effect, wipe, join

**Segment Boundary**:
The point where one Segment ends and the next starts; placed only at natural breaks (Scene change, Camera Move change, end of a Dialogue Line), never inside a Dialogue Line.
_Avoid_: Cut, split

**Timeline**:
The time axis of a Film with tracks for Camera Moves, Characters, Dialogue Lines and Sounds, onto which the user drags elements.
_Avoid_: Stage, board, storyboard

## Scene elements

**Character**:
A person or creature defined once per Film by name, appearance description, optional Reference Image, voice and default language, and reused across Scenes.
_Avoid_: Actor, persona, person

**Dialogue Line**:
One utterance on the Timeline: which Character speaks, to whom, the exact text, the language and the tone. A voiceover line is heard while the speaker's lips stay closed.
_Avoid_: Speech, line, subtitle

**Sound**:
A described sound over a time range of the Timeline: ambient (heard in the scene) or background music (heard only by the audience). Sounds may overlap.
_Avoid_: Audio, track, SFX

**Film Music**:
Background music placed on the Film's own time instead of inside one Scene, so the same music can play across several Scenes. Every Segment it covers hears the same music.
_Avoid_: Soundtrack, global sound, music bed

**Camera Move**:
A shot type (wide, medium, close-up) plus a movement (static, push in, pan, truck, tilt, arc, …) with an amplitude and a speed, over a time range; one camera only, so Camera Moves never overlap. A new shot type is a cut; a new movement with the same shot type is not.
_Avoid_: Camera, angle, shot

**Reference Image**:
An image that sets the look of a Character or the first frame of a Scene.
_Avoid_: Start picture, init image

## Output settings

**Quality Level**:
One of Low (768 lowres: 768 px long edge), Medium (480p draft), High (544p draft), Ultra (768 highres: H3 native 768 px short edge). Higher levels give more pixels.
_Avoid_: Resolution, preset

**Style**:
The visual look of the Film (for example live-action cinematic, anime, claymation), kept the same in every Scene. A Scene may set its own Style, or no Style, in place of the Film Style.
_Avoid_: Theme, look, filter

**Aspect Ratio**:
The frame proportion of a Film, such as 16:9, 9:16 or 1:1.
_Avoid_: Format, size

**Film LoRA**:
A LoRA with a weight that applies to every Segment of a Film, usually for style.
_Avoid_: Global LoRA, style model

**Character LoRA**:
A LoRA with a weight tied to one Character, applied only to Segments where that Character appears.
_Avoid_: Actor LoRA, identity model

**Continuity Mode**:
How a Film keeps Segments continuous: frame chain (each Segment starts from the previous Segment's last frame) or reference (each Segment is guided by the end of the previous Segment and the Characters' Reference Images).
_Avoid_: Mode, chaining type

## Assistance and catalog

**Prompt Assistant**:
An optional Gemini or OpenAI model, chosen by the user, that expands descriptions, writes one prompt per Segment and drafts a whole Film from a short idea.
_Avoid_: AI, helper, copilot

**Film Draft**:
A whole Timeline (Scenes, new Characters, Camera Moves, Dialogue Lines, Sounds, Film Music, Style) that the Prompt Assistant plans from the user's short idea. It replaces the Scenes, the Film Music and the saved Segment Prompts; the user's Characters and the Film settings stay.
_Avoid_: Auto scene, generated film, template

**Segment Prompt**:
The final text given to MiniMax H3 for one Segment, in the H3 prompt format, written from its Scene's description and including its Characters, Camera Moves, Sounds and Dialogue Lines. When a Scene has several Segments, its action is split over them in time order and never repeated.
_Avoid_: Prompt, description

**Stale Segment Prompt**:
A Segment Prompt whose Timeline content changed after it was written, and which waits for the user to regenerate or keep it.
_Avoid_: Outdated prompt, dirty prompt

**Invoke Connection**:
The optional address of the user's Invoke server, used only to list LoRAs and upload Reference Images, never to run workflows.
_Avoid_: Backend, server, API

**Catalog**:
The user's local collection of Films, with export and import.
_Avoid_: Library, gallery, archive
