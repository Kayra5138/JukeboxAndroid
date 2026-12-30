package expo.modules.jukeboxaudio.window

import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.view.View
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * What is done to the app's window as a whole, and what is kept from having all of it drawn again.
 *
 * A module of its own: the player's had grown to the edge of what one method
 * of the JVM may hold (8 Dec). A build from before it is a build without it,
 * and JavaScript asks for it by name.
 */
class JukeboxWindowModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("JukeboxWindow")

    /*
      The whole window drawn under one colour filter, each of red, green and
      blue multiplied by its gain, or as it is with none: a theme with less
      blue light in it, covers and pictures and all (Sepia, 8 Dec; see
      `Effects.warmth`). A layer of the window's own with the filter on its
      paint, so that everything in it, the app's views and the phone's alike,
      is filtered once as the window is put together, and nothing drawn
      anywhere has to know.
    */
    Function("warmWindow") { gains: List<Double>? ->
      val activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread {
        val window = activity.window?.decorView ?: return@runOnUiThread
        if (gains == null || gains.size != 3) {
          window.setLayerType(View.LAYER_TYPE_NONE, null)
          return@runOnUiThread
        }
        val matrix = ColorMatrix().apply { setScale(gains[0].toFloat(), gains[1].toFloat(), gains[2].toFloat(), 1f) }
        window.setLayerType(View.LAYER_TYPE_HARDWARE, Paint().apply { colorFilter = ColorMatrixColorFilter(matrix) })
      }
    }

    // The small record on the bar of what is playing, turning with the song: see [TurningView].
    View(TurningView::class) {
      Prop("seconds") { view: TurningView, seconds: Double -> view.seconds = seconds }
      Prop("rate") { view: TurningView, rate: Double -> view.rate = rate }
      Prop("round") { view: TurningView, round: Double -> view.round = round }
      OnViewDidUpdateProps { view: TurningView -> view.follow() }
    }

    // The three bars beside the song playing: see [BeatView].
    View(BeatView::class) {
      Prop("colour") { view: BeatView, colour: Int -> view.setColour(colour) }
      Prop("moving") { view: BeatView, moving: Boolean -> view.setMoving(moving) }
    }

    // The fire of a long combo in Tiles: see [FireView].
    View(FireView::class) {
      Prop("tongue") { view: FireView, tongue: Boolean -> view.tongue = tongue }
      Prop("step") { view: FireView, step: Int -> view.step = step }
      Prop("burning") { view: FireView, burning: Boolean -> view.burning = burning }
      Prop("seed") { view: FireView, seed: Int -> view.seed = seed }
      OnViewDidUpdateProps { view: FireView -> view.follow() }
    }
  }
}
