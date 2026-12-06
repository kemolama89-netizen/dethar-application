package com.dithar.app.floatingtasbeeh

/**
 * The floating Tasbeeh's optional background (2026-12-04). Pure decisions only, so they run on the JVM.
 *
 *  - [DEFAULT]: unchanged — the active look's deep veil, exactly as before this existed.
 *  - Three built-in gradients named for the times of remembrance — الفجر (dawn), الغروب (sunset),
 *    الليل (night). All deep enough that the look's ivory ink and gold stay readable on them with
 *    no overlay (FloatingBackgroundsTest checks the contrast). Drawn as one gradient: no image
 *    asset, no animation, nothing redrawn unless the view itself is.
 *  - [PHOTO]: one picture from the gallery, copied into the app scaled down to [PHOTO_MAX_EDGE_PX],
 *    drawn centre-cropped under a fixed veil of the look's deep colour at [PHOTO_SCRIM_ALPHA] —
 *    strong enough that the dhikr stays readable even on a white, busy photo.
 *
 * The web side mirrors these values in src/lib/floatingBackgrounds.ts (the in-app counter and the
 * Settings preview); FloatingBackgroundsTest fails if the two ever disagree.
 */
object FloatingBackgrounds {
    const val DEFAULT = "default"
    const val PHOTO = "photo"

    data class Gradient(val id: String, val stops: List<String>)

    val BUILT_IN = listOf(
        Gradient("fajr", listOf("#0f1d38", "#2b3557", "#5b4a5c")),
        Gradient("maghrib", listOf("#1a1730", "#3f2a3a", "#6a4636")),
        Gradient("layl", listOf("#05091a", "#0b1330", "#16234a")),
    )

    const val PHOTO_SCRIM_ALPHA = 0.82f
    const val PHOTO_MAX_EDGE_PX = 1440
    const val PHOTO_FILE_NAME = "floating_tasbeeh_background.jpg"

    fun isKnown(id: String?): Boolean = id == DEFAULT || id == PHOTO || BUILT_IN.any { it.id == id }

    /** An unknown or missing choice is the default, never an error. */
    fun normalize(id: String?): String = if (isKnown(id)) id!! else DEFAULT

    fun gradient(id: String): Gradient? = BUILT_IN.firstOrNull { it.id == id }

    /** The power-of-two decode sample size that keeps the longer edge at or above [maxEdge] without decoding it full size. */
    fun sampleSize(width: Int, height: Int, maxEdge: Int = PHOTO_MAX_EDGE_PX): Int {
        var sample = 1
        val longer = maxOf(width, height)
        while (longer / (sample * 2) >= maxEdge) sample *= 2
        return sample
    }

    /** Centre-crop: the scale and offsets that cover [dstW]×[dstH] with a [srcW]×[srcH] image. */
    fun centerCrop(srcW: Int, srcH: Int, dstW: Int, dstH: Int): Triple<Float, Float, Float> {
        if (srcW <= 0 || srcH <= 0) return Triple(1f, 0f, 0f)
        val scale = maxOf(dstW.toFloat() / srcW, dstH.toFloat() / srcH)
        return Triple(scale, (dstW - srcW * scale) / 2f, (dstH - srcH * scale) / 2f)
    }
}
