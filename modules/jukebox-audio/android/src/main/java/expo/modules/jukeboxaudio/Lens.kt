package expo.modules.jukeboxaudio

import android.graphics.RenderEffect
import android.graphics.RuntimeShader
import android.graphics.Shader
import androidx.annotation.RequiresApi

/**
 * The edge of a pane of glass bending what is behind it, as a thick lens
 * does: what is drawn near its rim is what lies nearer its middle, drawn
 * larger, more so the nearer the edge, so that a row passing under the edge
 * is seen to swell and curve round it; and the whole of it a little
 * magnified, so that a pane over something even is still seen to bend it. The light along
 * the rim is the pane's own (`PaneLight`), drawn once: one drawn here as well
 * stood a little off it, two rims not quite on each other (26 Nov, Kayra).
 *
 * A [RuntimeShader], so Android 13 and later only. It is run over the strip
 * of the list a [FrostView] keeps at its own size, before a light blur, and
 * costs a handful of sums a pixel there: the strip is the dear part, and
 * [FrostView] already draws it.
 */
@RequiresApi(33)
internal object Lens {
  private const val SOURCE = """
    uniform shader content;
    uniform float2 size;
    uniform float2 origin;
    uniform float corner;
    uniform float rim;
    uniform float strength;
    uniform float zoom;
    uniform float across;
    uniform float fish;
    uniform float4 drawn;

    float shape(float2 p, float2 box, float r) {
      float2 q = abs(p) - box + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    half4 main(float2 xy) {
      float2 box = size * 0.5;
      float2 p = xy - origin - box;
      if (shape(p, box, corner) > 0.0) return content.eval(xy);
      /*
        As through a fisheye: the middle of the pane drawn larger and its
        edges smaller, by how far out each point is across the ellipse the
        pane is drawn round, so that a straight line under it bows outwards
        from the middle (26 Nov, Kayra: "warped, like a fisheye"). Never
        folding over: the further out, always the further out it draws from.
        And the whole pane a little nearer besides, by [zoom].
      */
      float2 middle = origin + box;
      float2 q = p / box;
      float f = 1.0 - fish + fish * min(dot(q, q), 1.0);
      float2 at = middle + p * f * (1.0 - zoom);
      /*
        Drawn from nearer the pane's spine, the line along its middle, the
        nearer the edge: so that what is under it is magnified towards the
        rim, as through a lens, where it was squeezed in from outside and
        looked smaller (26 Nov, Kayra: "enlarge, don't shrink"). One direction
        everywhere, turning smoothly, where the way to the nearest edge turned
        over at the middle and along the diagonals into the ends, and the pane
        fell into pieces (Kayra: "several sections"). By a share of the way
        to the spine, so that it is never drawn from past it, which would turn
        it inside out: at the very edge [strength] of the way there.
      */
      float r = min(box.x, box.y);
      float2 spine = box - r;
      float2 v = p - clamp(p, -spine, spine);
      float l = length(v);
      if (l > 0.0001) {
        float k = clamp(l / r, 0.0, 1.0);
        at = at - (v / l) * (strength * 0.5 * r * k * k);
      }
      /*
        And sideways the whole length of it, more the nearer its ends: from
        its spine alone, a long bar was bent sideways only in the round of its
        ends, and hardly at all to the eye (26 Nov, Kayra). The same way, from
        nearer the middle, by at most [across] of the way there at its ends.
      */
      float side = clamp(abs(p.x) / box.x, 0.0, 1.0);
      at.x = at.x - sign(p.x) * across * 0.5 * box.x * side * side;
      /*
        Never from where nothing is drawn: past the edge of the screen there
        is only the window's colour. Turned back in at that edge as a mirror
        would, rather than held to it: held, the last column of the screen
        was drawn again and again, and the ends of a bar near the edge were
        streaks (26 Nov).
      */
      at = drawn.zw - abs(drawn.zw - at);
      at = drawn.xy + abs(at - drawn.xy);
      at = clamp(at, drawn.xy, drawn.zw);
      return content.eval(at);
    }
  """

  /** The lens's program, made once for each view that bends: making it is the dear part, and the measures change. */
  fun shader(): RuntimeShader = RuntimeShader(SOURCE)

  /**
   * The lens for a pane [wide] by [high] whose top left is at [origin] in the
   * strip, with corners of [corner], magnifying towards its rim (at the edge
   * drawn from [strength] of the way to its spine), sideways towards its
   * ends as well ([across] of the way to its middle there), drawn as
   * through a fisheye by [fish], all of it [zoom] nearer, and then out of
   * focus by [blur];
   * never taking from outside [drawn], the part of the strip that is on the
   * screen (left, top, right, bottom). All in the strip's pixels. Made again
   * when any of these change, through [shader]: an effect keeps what it was
   * made with.
   */
  fun effect(
    shader: RuntimeShader,
    wide: Float,
    high: Float,
    origin: Float,
    corner: Float,
    rim: Float,
    strength: Float,
    zoom: Float,
    across: Float,
    fish: Float,
    blur: Float,
    drawn: FloatArray
  ): RenderEffect {
    shader.setFloatUniform("size", wide, high)
    shader.setFloatUniform("origin", origin, origin)
    shader.setFloatUniform("corner", minOf(corner, minOf(wide, high) / 2f))
    shader.setFloatUniform("rim", rim)
    shader.setFloatUniform("strength", strength)
    shader.setFloatUniform("zoom", zoom)
    shader.setFloatUniform("across", across)
    shader.setFloatUniform("fish", fish)
    shader.setFloatUniform("drawn", drawn)
    val lens = RenderEffect.createRuntimeShaderEffect(shader, "content")
    if (blur <= 0f) return lens
    /*
      Bent first and blurred after, so that the whole pane is as far out of
      focus: blurred first, what the rim squeezed in had its blur squeezed
      with it and came through sharp, the top and the foot of the bar looking
      like no glass at all beside its middle (26 Nov, Kayra).
    */
    return RenderEffect.createChainEffect(RenderEffect.createBlurEffect(blur, blur, Shader.TileMode.CLAMP), lens)
  }
}
