package pe.goplan.app

import android.content.pm.ApplicationInfo
import android.os.CancellationSignal
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.util.concurrent.Executor

class DebugMainActivity : FlutterActivity() {
    private data class Attempt(val cancel: CancellationSignal, val result: MethodChannel.Result)

    private var channel: MethodChannel? = null
    private var pending: Attempt? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        if ((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) == 0) return

        channel = MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            "pe.goplan.app/google_identity",
        ).also { bridge ->
            bridge.setMethodCallHandler { call, result ->
                if (call.method == "requestIdToken") {
                    val arguments = call.arguments as? Map<*, *>
                    requestIdToken(
                        arguments?.get("serverClientId") as? String,
                        arguments?.get("nonce") as? String,
                        result,
                    )
                } else {
                    result.notImplemented()
                }
            }
        }
    }

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        channel?.setMethodCallHandler(null)
        channel = null
        pending?.let { attempt ->
            pending = null
            attempt.cancel.cancel()
            attempt.result.success(null)
        }
        super.cleanUpFlutterEngine(flutterEngine)
    }

    private fun requestIdToken(serverClientId: String?, nonce: String?, result: MethodChannel.Result) {
        if (pending != null || isFinishing || isDestroyed ||
            serverClientId == null || !WEB_CLIENT_ID.matches(serverClientId) ||
            nonce == null || !NONCE.matches(nonce)
        ) {
            unavailable(result)
            return
        }

        val attempt = Attempt(CancellationSignal(), result)
        pending = attempt
        try {
            val option = GetSignInWithGoogleOption.Builder(serverClientId).setNonce(nonce).build()
            val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
            CredentialManager.create(this).getCredentialAsync(
                this,
                request,
                attempt.cancel,
                Executor { runOnUiThread(it) },
                object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
                    override fun onResult(response: GetCredentialResponse) {
                        if (pending !== attempt) return
                        pending = null
                        val credential = response.credential
                        if (credential !is CustomCredential ||
                            credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
                        ) {
                            unavailable(result)
                            return
                        }
                        val token = try {
                            GoogleIdTokenCredential.createFrom(credential.data).idToken
                        } catch (_: GoogleIdTokenParsingException) {
                            null
                        }
                        if (token.isNullOrEmpty()) unavailable(result) else result.success(token)
                    }

                    override fun onError(error: GetCredentialException) {
                        if (pending !== attempt) return
                        pending = null
                        if (error is GetCredentialCancellationException) {
                            result.success(null)
                        } else {
                            unavailable(result)
                        }
                    }
                },
            )
        } catch (_: RuntimeException) {
            if (pending !== attempt) return
            pending = null
            attempt.cancel.cancel()
            unavailable(result)
        }
    }

    private fun unavailable(result: MethodChannel.Result) {
        result.error("GOOGLE_UNAVAILABLE", "No se pudo obtener la credencial de Google.", null)
    }

    private companion object {
        val WEB_CLIENT_ID = Regex("[A-Za-z0-9_-]+\\.apps\\.googleusercontent\\.com")
        val NONCE = Regex("[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]")
    }
}
