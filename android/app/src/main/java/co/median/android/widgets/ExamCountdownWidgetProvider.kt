package co.median.android.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews
import co.median.android.R
import java.util.Calendar
import java.util.concurrent.TimeUnit

class ExamCountdownWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    companion object {
        fun updateAppWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
            val views = RemoteViews(context.packageName, R.layout.widget_exam_countdown)

            // Setup Target Exam Date Target (Wednesday, August 5, 2026)
            val targetCalendar = Calendar.getInstance().apply {
                set(Calendar.YEAR, 2026)
                set(Calendar.MONTH, Calendar.AUGUST)
                set(Calendar.DAY_OF_MONTH, 5)
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
            }

            val currentCalendar = Calendar.getInstance()
            val diffMs = targetCalendar.timeInMillis - currentCalendar.timeInMillis

            if (diffMs > 0) {
                val days = TimeUnit.MILLISECONDS.toDays(diffMs)
                val hours = TimeUnit.MILLISECONDS.toHours(diffMs) % 24
                val minutes = TimeUnit.MILLISECONDS.toMinutes(diffMs) % 60
                val seconds = TimeUnit.MILLISECONDS.toSeconds(diffMs) % 60

                views.setTextViewText(R.id.countdown_days, String.format("%02d", days))
                views.setTextViewText(R.id.countdown_hours, String.format("%02d", hours))
                views.setTextViewText(R.id.countdown_minutes, String.format("%02d", minutes))
                views.setTextViewText(R.id.countdown_seconds, String.format("%02d", seconds))
            } else {
                views.setTextViewText(R.id.countdown_days, "00")
                views.setTextViewText(R.id.countdown_hours, "00")
                views.setTextViewText(R.id.countdown_minutes, "00")
                views.setTextViewText(R.id.countdown_seconds, "00")
            }

            // Sync static values shown in snapshot images
            views.setTextViewText(R.id.coverage_percent_text, "86%")
            views.setProgressBar(R.id.syllabus_progress, 100, 86, false)
            views.setTextViewText(R.id.coverage_description, "Completed 6 out of 7 topics in your curriculum. Keep moving forward!")
            views.setTextViewText(R.id.upcoming_tasks_status, "No tasks scheduled in next 12 hours")

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
