import type { MusicEngine } from '../../engine/MusicEngine'
import { getTechniqueTextById } from '../../engine/models/techniqueTextOps'
import type { EditableTextSource } from './TextEditController'

/** Used only if the engraved mark cannot be measured (it always can in a real browser). */
const FALLBACK_FONT = { family: 'Academico, serif', sizePx: 21.33, weight: 'normal', style: 'normal' }

/**
 * ⭐ {@link EditableTextSource} for a {@link TechniqueText} (docs/plans/technique-text-plan.md T2) — the
 * tempo source's shape (`TempoTextSource`), and for its reasons: the overlay's place, font and BASELINE are
 * read off the ENGRAVED mark while it is still drawn (snapshotted at construction — once
 * {@link hideOriginal} runs it is gone from the render), so they are true by construction.
 *
 * The mark IS its words: the box edits the whole string, and the commit writes it back verbatim.
 * ⏭️ No word menu and no Ctrl+number-pad symbols yet — T3.
 */
export class TechniqueTextSource implements EditableTextSource {
  readonly kind = 'technique' as const

  private readonly screenRect: { x: number; y: number; width: number; height: number }
  private readonly font: { fontFamily: string; fontSize: string; fontStyle: string; fontWeight: string; color: string }
  private readonly baselineY: number | undefined

  constructor(
    readonly targetId: string,
    readonly isNew: boolean,
    private engine: MusicEngine,
    private getCanvas: () => HTMLElement | null,
    private render: () => void,
    private getZoom: () => number = () => 1,
    /** The INITIAL box text: `''` for Alt+T (the placed mark carries a placeholder only so it renders a box
     *  to measure); undefined ⇒ the model's own words. */
    private seedText?: string,
  ) {
    // Scoped to the score's own <svg> — ids repeat across a torn-down SVG.
    const svg = this.getCanvas()?.querySelector('svg') ?? null
    const anchor = (svg?.querySelector(`[id="${targetId}"] text`) ?? null) as SVGTextElement | null
    this.screenRect = this.measureRect(anchor)
    this.font = this.measureFont(anchor)
    this.baselineY = this.measureBaseline(anchor)
  }

  /** Where the overlay goes: the words' own box, in viewport pixels (`getBoundingClientRect` already folds in
   *  scroll, the SVG's CTM and the zoom). */
  private measureRect(anchor: SVGTextElement | null): { x: number; y: number; width: number; height: number } {
    if (!anchor || typeof anchor.getBoundingClientRect !== 'function') return { x: 0, y: 0, width: 0, height: 0 }
    const r = anchor.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  }

  /** The screen y the words SIT ON — the `<text>`'s own `y` through its screen CTM (the tempo source's
   *  reading); undefined outside a real browser, and the overlay then aligns tops. */
  private measureBaseline(anchor: SVGTextElement | null): number | undefined {
    if (!anchor || typeof anchor.getScreenCTM !== 'function' || typeof DOMPoint !== 'function') return undefined
    const ctm = anchor.getScreenCTM()
    if (!ctm) return undefined
    const y = anchor.y?.baseVal?.numberOfItems ? anchor.y.baseVal.getItem(0).value : 0
    const x = anchor.x?.baseVal?.numberOfItems ? anchor.x.baseVal.getItem(0).value : 0
    return new DOMPoint(x, y).matrixTransform(ctm).y
  }

  /** The font the words are ACTUALLY engraved in. ⚠️ The zoom is a CSS scale on the score layer: it scales
   *  what is painted but not the computed size, so the size is scaled by hand (the overlay is `fixed`). */
  private measureFont(anchor: SVGTextElement | null): { fontFamily: string; fontSize: string; fontStyle: string; fontWeight: string; color: string } {
    if (!anchor || typeof getComputedStyle !== 'function') {
      return {
        fontFamily: FALLBACK_FONT.family,
        fontSize: `${FALLBACK_FONT.sizePx * this.getZoom()}px`,
        fontStyle: FALLBACK_FONT.style,
        fontWeight: FALLBACK_FONT.weight,
        color: '#000000',
      }
    }
    const cs = getComputedStyle(anchor)
    const px = parseFloat(cs.fontSize) || FALLBACK_FONT.sizePx
    return {
      fontFamily: cs.fontFamily || FALLBACK_FONT.family,
      fontSize: `${px * this.getZoom()}px`,
      fontStyle: cs.fontStyle || FALLBACK_FONT.style,
      fontWeight: cs.fontWeight || FALLBACK_FONT.weight,
      color: '#000000',
    }
  }

  /** `??`, not `||`: an explicit `''` seed (Alt+T's blank box) wins over the placeholder in the model. */
  getText(): string {
    return this.seedText ?? getTechniqueTextById(this.engine.getScore(), this.targetId)?.text ?? ''
  }

  getScreenRect(): { x: number; y: number; width: number; height: number } {
    return this.screenRect
  }

  getBaselineY(): number | undefined {
    return this.baselineY
  }

  getFontCSS(): { fontFamily: string; fontSize: string; fontStyle: string; fontWeight: string; color: string } {
    return this.font
  }

  /**
   * Persist the words. BLANK words remove the mark — a technique with no words draws nothing to select or
   * delete: a NEW one was only previewed, so it goes with no undo entry; an existing one is a removal the
   * user can undo. A NEW mark's first words are ONE undo entry with its placement.
   */
  commit(text: string): void {
    if (!getTechniqueTextById(this.engine.getScore(), this.targetId)) return
    if (text.trim() === '') {
      if (this.isNew) this.engine.technique.discardTyped(this.targetId)
      else this.engine.technique.remove(this.targetId)
    } else if (this.isNew) {
      this.engine.technique.commitTyped(this.targetId, text)
    } else {
      this.engine.technique.setText(this.targetId, text)
    }
    this.render()
  }

  /** Escape: a freshly placed mark leaves nothing behind — not even an undo entry; an existing one is untouched. */
  cancel(): void {
    if (this.isNew) {
      this.engine.technique.discardTyped(this.targetId)
      this.render()
    }
  }

  /** Take the engraved words off the page while the box shows them — the renderer skips the mark
   *  (`RenderPass.suppressedTextId`); no fragile DOM hiding. */
  hideOriginal(hidden: boolean): void {
    this.engine.setSuppressedTextId(hidden ? this.targetId : null)
    this.render()
  }
}
