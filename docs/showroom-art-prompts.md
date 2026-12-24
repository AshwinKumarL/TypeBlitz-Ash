# Showroom artwork

The homepage uses 99 AI-generated full-scene WebP images, covering the existing 11 cars and 9 paint choices. The original PNG masters are in this folder. The game and garage retain their existing 3D models.

## Generation

Built-in ImageGen was used. Each car's cobalt scene used its existing game render as a silhouette reference and the approved Skyline image as a studio-lighting reference. The approved Skyline cobalt image was reused.

Base prompt template

> Create a genuinely photorealistic premium automotive showroom photograph of a real [vehicle description]. First reference shows the low-poly game model to reimagine as an actual mechanically detailed vehicle, retain recognizable silhouette and key design cues. Second reference is ONLY the premium showroom lighting and composition style, do not copy its Nissan vehicle. Rich deep metallic cobalt blue paint, physically plausible glossy softbox reflections, real glass, detailed wheels, rubber tires, lamps and grille. Front three-quarter view, nose points left. Entire vehicle on right 60% with breathing room, empty dark left 40% for UI overlay. Dark charcoal indoor studio, three overhead rectangular softboxes, soft light beams, polished dark concrete with believable contact shadows and restrained reflections, thin warm gold floor ring. Wide landscape 16:9, professional automotive photography, crisp, cinematic but natural. No text, no logos, no interface, no people, no watermarks. Avoid toy-like low-poly surfaces.

Color edit template

> Edit this exact premium photorealistic automotive showroom photograph. Change ONLY the painted body panels from blue to [paint description]. Preserve the exact same vehicle design, panel shapes, proportions, wheels, tires, lights, glass, decals and stripes, camera position, framing, showroom, floor ring, softboxes, shadows, aspect ratio and composition. Keep natural realistic metallic clearcoat and physically plausible softbox highlights. Adjust the reflected body color on the floor to match. Everything else stays identical. No new text, graphics, UI, logos or people.

Paint descriptions used were deep metallic crimson red, warm metallic amber gold, rich metallic emerald green, deep metallic magenta pink, metallic cyan teal, neutral metallic silver, dark metallic graphite blue-black, and rich metallic violet purple.

The generated designs are interpretations of the source cars. Small details can vary between color edits. The homepage uses the closest palette color when a saved paint is outside the nine choices.
