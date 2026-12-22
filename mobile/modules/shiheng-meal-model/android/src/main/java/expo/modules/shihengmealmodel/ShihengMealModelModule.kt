package expo.modules.shihengmealmodel

import android.os.Build
import androidx.annotation.RequiresApi
import com.google.mlkit.genai.common.DownloadStatus
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.TextPart
import com.google.mlkit.genai.prompt.generateContentRequest
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.flow.firstOrNull
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.withTimeoutOrNull

class ShihengMealModelModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ShihengMealModel")

    AsyncFunction("read") Coroutine { prompt: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
        mapOf("status" to "unavailable")
      } else {
        AicoreMealModel.read(prompt)
      }
    }

    AsyncFunction("download") Coroutine { ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) "unavailable" else AicoreMealModel.download()
    }
  }
}

@RequiresApi(Build.VERSION_CODES.O)
private object AicoreMealModel {
  private val request = Mutex()

  suspend fun read(prompt: String): Map<String, String> {
    if (!request.tryLock()) return mapOf("status" to "busy")
    try {
      val model = Generation.getClient()
      try {
        return when (withTimeoutOrNull(3_000) { model.checkStatus() }) {
          FeatureStatus.AVAILABLE -> {
            val response = withTimeoutOrNull(18_000) {
              model.generateContent(generateContentRequest(TextPart(prompt)) {
                temperature = 0.1f
                maxOutputTokens = 1_500
              })
            }
            val text = response?.candidates?.firstOrNull()?.text.orEmpty()
            if (text.isBlank()) mapOf("status" to "failed") else mapOf("status" to "ready", "text" to text)
          }
          FeatureStatus.DOWNLOADABLE -> mapOf("status" to "downloadable")
          FeatureStatus.DOWNLOADING -> mapOf("status" to "downloading")
          FeatureStatus.UNAVAILABLE -> mapOf("status" to "unavailable")
          else -> mapOf("status" to "failed")
        }
      } finally {
        model.close()
      }
    } finally {
      request.unlock()
    }
  }

  suspend fun download(): String {
    if (!request.tryLock()) return "busy"
    try {
      val model = Generation.getClient()
      try {
        return when (withTimeoutOrNull(3_000) { model.checkStatus() }) {
          FeatureStatus.AVAILABLE -> "available"
          FeatureStatus.DOWNLOADING -> "downloading"
          FeatureStatus.DOWNLOADABLE -> {
            val result = withTimeoutOrNull(15 * 60 * 1_000L) {
              model.download().firstOrNull { it is DownloadStatus.DownloadCompleted || it is DownloadStatus.DownloadFailed }
            }
            if (result is DownloadStatus.DownloadCompleted) "available" else "failed"
          }
          FeatureStatus.UNAVAILABLE -> "unavailable"
          else -> "failed"
        }
      } finally {
        model.close()
      }
    } finally {
      request.unlock()
    }
  }
}
