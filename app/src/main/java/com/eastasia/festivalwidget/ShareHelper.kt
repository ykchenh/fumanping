package com.eastasia.festivalwidget

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.util.Base64
import androidx.core.content.FileProvider
import java.io.File

/** Writes the rendered card to the private cache and opens the system share sheet with a content:// URI. */
object ShareHelper {
    private const val PREFIX = "data:image/jpeg;base64,"

    fun decode(dataUrl: String): ByteArray? = try {
        if (dataUrl.startsWith(PREFIX)) Base64.decode(dataUrl.substring(PREFIX.length), Base64.DEFAULT) else null
    } catch (_: IllegalArgumentException) {
        null
    }

    fun writeCard(activity: Activity, bytes: ByteArray): File {
        val dir = File(activity.cacheDir, "share").apply { mkdirs() }
        // receivers may still be reading a recent card, so only drop day-old ones
        val limit = System.currentTimeMillis() - 24 * 3600_000L
        dir.listFiles()?.filter { it.lastModified() < limit }?.forEach { it.delete() }
        return File(dir, "festival_${System.currentTimeMillis()}.jpg").apply { writeBytes(bytes) }
    }

    fun share(activity: Activity, file: File, title: String) {
        val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "image/jpeg"
            putExtra(Intent.EXTRA_STREAM, uri)
            clipData = ClipData.newUri(activity.contentResolver, title, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        activity.startActivity(Intent.createChooser(send, title))
    }
}
