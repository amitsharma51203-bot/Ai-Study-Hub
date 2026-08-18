package co.median.android.notification

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import co.median.android.R
import java.util.regex.Pattern

class TaskReminderReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val taskTitle = intent.getStringExtra("TASK_TITLE") ?: "Task Reminder"
        val taskTime = intent.getStringExtra("TASK_TIME") ?: "Scheduled Time"
        val taskDesc = intent.getStringExtra("TASK_DESC") ?: ""
        val notificationId = intent.getIntExtra("NOTIFICATION_ID", 1001)

        val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        // Android 8.0+ ke liye Notification Channel create karna mandatory hai
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Task reminder notification panel alerts"
            }
            notificationManager.createNotificationChannel(channel)
        }

        // Description me se YouTube link detect karne ke liye helper regex logic
        val ytLink = extractYoutubeLink(taskDesc)

        // Tap Action Intent: Agar YouTube link hai to browser/YT app kholega, nahi to main activity kholega
        val tapIntent = if (!ytLink.isNullOrEmpty()) {
            Intent(Intent.ACTION_VIEW, Uri.parse(ytLink)).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
        } else {
            // Default app launch target selection
            context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
        }

        val tapPendingIntent = PendingIntent.getActivity(
            context,
            notificationId,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        // Dismiss Action Intent: Is par click karne par notification cancel ho jayegi
        val dismissIntent = Intent(context, NotificationDismissReceiver::class.java).apply {
            putExtra("NOTIFICATION_ID", notificationId)
        }
        val dismissPendingIntent = PendingIntent.getBroadcast(
            context,
            notificationId,
            dismissIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        // Notification Builder Setup (Clean, compact aur interactive design)
        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification) // App icon reference
            .setContentTitle("$taskTitle - $taskTime") // Upar Task Name aur Time
            .setContentText(taskDesc) // Description text template jisme link bhi ho sakta hai
            .setStyle(NotificationCompat.BigTextStyle().bigText(taskDesc)) // Bada description expand karne ke liye
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(tapPendingIntent) // Link/App opening action trigger
            .addAction(
                R.drawable.ic_actionbar, // Tiny dismiss icon asset
                "Dismiss", // Button label text
                dismissPendingIntent // Notification dismiss listener callback
            )

        notificationManager.notify(notificationId, builder.build())
    }

    // Task Description me se dynamic YouTube URLs fetch karne ka helper function
    private fun extractYoutubeLink(text: String): String? {
        val ytRegex = "https?://(www\\.)?(youtube\\.com|youtu\\.be)/\\S+"
        val pattern = Pattern.compile(ytRegex, Pattern.CASE_INSENSITIVE)
        val matcher = pattern.matcher(text)
        return if (matcher.find()) {
            matcher.group()
        } else {
            null
        }
    }

    companion object {
        const val CHANNEL_ID = "task_reminder_channel"
        const val CHANNEL_NAME = "Task Reminders"
    }
}
