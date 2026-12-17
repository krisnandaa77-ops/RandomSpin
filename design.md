# Design: Spin Random admin panel

The design system of the admin panel. Read this before changing an admin page, and extend it here
instead of inventing per page. The spin stage has its own themes in `src/styles/spin.css`.

- **Genre:** modern-minimal. **Tone:** backstage control room.
- **Structure:** Narrative Workflow. The menu is the order of the work (1 Peserta, 2 Hadiah, 3 Pengaturan, then Pemenang), and every page leads to the next step.
- **Tokens:** `src/styles/tokens.css`. Never write raw colours or fonts in `main.css`.

## Surfaces
- **Night** (`--color-night*`, deep wine): the rail, the control deck, the settings preview, login. It frames the stage, so use it only there.
- **Paper** (`--color-paper`) is the page. **Panels** (`.panel`) are white sheets on it: head, content to the edges, foot.

## Accent
Cellular World red marks one thing per page: the next action. The "Buka layar undian" button in the rail is cream for that reason. Green means done, amber means something is missing.

## Type
Futura Demi (`--font-display`) for page titles, the deck headline and key figures. Plus Jakarta Sans for everything else. No italics in headings, no uppercase labels.

## Rules
- Previews are the real stage (`SampleStage`). Pass `winners` to show the actual state. Example names appear only in templates and settings, never as if they had won.
- Destructive actions are quiet buttons at the foot of a panel and ask for confirmation.
- Touch targets are at least 44px (`--hit`); small icon buttons inside a row may be 40px wide.
- Check 320, 375, 414, 768, 1024 and 1366px: no sideways scroll, no button text on two lines.
