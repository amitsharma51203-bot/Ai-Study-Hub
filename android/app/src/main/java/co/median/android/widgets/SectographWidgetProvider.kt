package co.median.android.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import co.median.android.R

class SectographWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateSectographWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_TOGGLE_HOURS) {
            val mode = intent.getIntExtra("mode", 12)
            selectedHoursMode = mode

            // Force update all visible Sectograph widgets instantly
            val appWidgetManager = AppWidgetManager.getInstance(context)
            val thisWidget = ComponentName(context, SectographWidgetProvider::class.java)
            val appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget)
            onUpdate(context, appWidgetManager, appWidgetIds)
        }
    }

    private fun updateSectographWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
        val views = RemoteViews(context.packageName, R.layout.widget_sectograph)

        // Render dynamic high fidelity visual dial representation
        val dialBitmap = SectographDrawer.drawDial(context, 400, 400, selectedHoursMode)
        views.setImageViewBitmap(R.id.sectograph_dial_image, dialBitmap)

        // Setup custom click intents for interactive hour selector buttons
        views.setOnClickPendingIntent(R.id.btn_toggle_6h, getPendingSelfIntent(context, 6))
        views.setOnClickPendingIntent(R.id.btn_toggle_12h, getPendingSelfIntent(context, 12))
        views.setOnClickPendingIntent(R.id.btn_toggle_24h, getPendingSelfIntent(context, 24))

        // Update active UI selections
        views.setInt(R.id.btn_toggle_6h, "setBackgroundResource", if (selectedHoursMode == 6) R.drawable.widget_button_active else R.drawable.widget_button_inactive)
        views.setInt(R.id.btn_toggle_12h, "setBackgroundResource", if (selectedHoursMode == 12) R.drawable.widget_button_active else R.drawable.widget_button_inactive)
        views.setInt(R.id.btn_toggle_24h, "setBackgroundResource", if (selectedHoursMode == 24) R.drawable.widget_button_active else R.drawable.widget_button_inactive)

        // Schedule logs and labels update
        views.setTextViewText(R.id.active_task_title, "No active task scheduled")
        views.setTextViewText(R.id.upcoming_tasks_sectograph, "No tasks scheduled in next 12 hours")
        views.setTextViewText(R.id.study_time_summary, "0.0 Hours (0 Blocks)")

        appWidgetManager.updateAppWidget(appWidgetId, views)
    }

    private fun getPendingSelfIntent(context: Context, mode: Int): PendingIntent {
        val intent = Intent(context, SectographWidgetProvider::class.java).apply {
            action = ACTION_TOGGLE_HOURS
            putExtra("mode", mode)
        }
        return PendingIntent.getBroadcast(
            context,
            mode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    companion object {
        const val ACTION_TOGGLE_HOURS = "co.median.android.widgets.ACTION_TOGGLE_HOURS"
        private var selectedHoursMode = 12 // Default 12 hours block mode
    }
}
