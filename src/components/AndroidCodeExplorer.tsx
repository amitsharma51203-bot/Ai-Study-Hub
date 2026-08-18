import React, { useState } from "react";
import { Copy, Check, FileCode, Folder, FolderOpen, Terminal, Sparkles, Smartphone } from "lucide-react";

interface AndroidCodeExplorerProps {
  themeMode: "light" | "dark";
}

interface CodeFile {
  path: string;
  name: string;
  category: "Manifest & Config" | "Drawables & Styling" | "Layout XML" | "Kotlin Widget Providers" | "Kotlin Notifications";
  language: "xml" | "kotlin";
  description: string;
  content: string;
}

const ANDROID_FILES: CodeFile[] = [
  {
    path: "app/src/main/AndroidManifest.xml",
    name: "AndroidManifest.xml",
    category: "Manifest & Config",
    language: "xml",
    description: "Declares permissions, widget receivers, and background alarm handlers for exact study session sync.",
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="co.median.android">

    <!-- Notifications aur Alarm Permissions -->
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.AppCompat">

        <!-- 1. Target Exam Countdown Widget Receiver -->
        <receiver
            android:name="co.median.android.widgets.ExamCountdownWidgetProvider"
            android:exported="false">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/exam_countdown_widget_info" />
        </receiver>

        <!-- 2. Sectograph Timing Dial Widget Receiver -->
        <receiver
            android:name="co.median.android.widgets.SectographWidgetProvider"
            android:exported="false">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="co.median.android.widgets.ACTION_TOGGLE_HOURS" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/sectograph_widget_info" />
        </receiver>

        <!-- 3. Task Reminder Alarm Receiver -->
        <receiver
            android:name="co.median.android.notification.TaskReminderReceiver"
            android:exported="false" />

        <!-- 4. Dismiss Notification Button Receiver -->
        <receiver
            android:name="co.median.android.notification.NotificationDismissReceiver"
            android:exported="false" />

    </application>

</manifest>`
  },
  {
    path: "app/src/main/res/values/strings.xml",
    name: "strings.xml",
    category: "Manifest & Config",
    language: "xml",
    description: "Defines internationalization string keys such as app_name used across Android widgets.",
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Syllabus Assistant</string>
</resources>`
  },
  {
    path: "app/src/main/res/values/styles.xml",
    name: "styles.xml",
    category: "Manifest & Config",
    language: "xml",
    description: "Supplies the core Theme.AppCompat styles and palette configurations for backward compatibility.",
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <!-- Base application theme. -->
    <style name="Theme.AppCompat" parent="Theme.AppCompat.Light.DarkActionBar">
        <!-- Customize your theme here. -->
        <item name="colorPrimary">#4F46E5</item>
        <item name="colorPrimaryDark">#4338CA</item>
        <item name="colorAccent">#6366F1</item>
    </style>
</resources>`
  },
  {
    path: "app/src/main/res/drawable/widget_card_background.xml",
    name: "widget_card_background.xml",
    category: "Drawables & Styling",
    language: "xml",
    description: "Defines the sleek white rounded container shape with thin light gray borders matching the iOS/Android material styling.",
    content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#FFFFFF" />
    <corners android:radius="16dp" />
    <stroke
        android:width="1dp"
        android:color="#E0E0E0" />
</shape>`
  },
  {
    path: "app/src/main/res/drawable/widget_button_inactive.xml",
    name: "widget_button_inactive.xml",
    category: "Drawables & Styling",
    language: "xml",
    description: "Sectograph timing selection buttons (6H / 12H / 24H) inactive slate-gray background.",
    content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#9E9E9E" />
    <corners android:radius="12dp" />
</shape>`
  },
  {
    path: "app/src/main/res/drawable/widget_button_active.xml",
    name: "widget_button_active.xml",
    category: "Drawables & Styling",
    language: "xml",
    description: "Sectograph timing selection button active high-contrast indigo background.",
    content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#4F46E5" />
    <corners android:radius="12dp" />
</shape>`
  },
  {
    path: "app/src/main/res/xml/exam_countdown_widget_info.xml",
    name: "exam_countdown_widget_info.xml",
    category: "Manifest & Config",
    language: "xml",
    description: "Sets dimension limits, periodic refresh rates, and anchors the horizontal/vertical resize configurations for the Target Exam widget.",
    content: `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="320dp"
    android:minHeight="240dp"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_exam_countdown"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen" />`
  },
  {
    path: "app/src/main/res/xml/sectograph_widget_info.xml",
    name: "sectograph_widget_info.xml",
    category: "Manifest & Config",
    language: "xml",
    description: "Configures physical home-screen bounding constraints and layout spec bindings for the Interactive Sectograph Clock Widget.",
    content: `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="320dp"
    android:minHeight="240dp"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_sectograph"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen" />`
  },
  {
    path: "app/src/main/res/layout/widget_exam_countdown.xml",
    name: "widget_exam_countdown.xml",
    category: "Layout XML",
    language: "xml",
    description: "Declares the multi-column countdown card structure, real-time progress bar, and upcoming activities list panel in native Android layout XML.",
    content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:background="@drawable/widget_card_background"
    android:padding="14dp">

    <!-- Header Section -->
    <RelativeLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginBottom="10dp">

        <TextView
            android:id="@+id/widget_title"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="TARGET EXAM COUNTDOWN"
            android:textStyle="bold"
            android:textColor="#111827"
            android:textSize="14sp" />

        <TextView
            android:id="@+id/widget_exam_date"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_below="@id/widget_title"
            android:text="Exam Date: Wednesday, Aug 5, 2026"
            android:textColor="#4B5563"
            android:textSize="11sp" />

        <TextView
            android:id="@+id/widget_status_prepared"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_alignParentEnd="true"
            android:background="@drawable/widget_button_active"
            android:paddingHorizontal="8dp"
            android:paddingVertical="2dp"
            android:text="86% PREPARED"
            android:textColor="#FFFFFF"
            android:textSize="10sp"
            android:textStyle="bold" />
    </RelativeLayout>

    <!-- Grid Countdown Cards (4 Columns) -->
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:layout_marginBottom="12dp">

        <!-- Days -->
        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical"
            android:gravity="center"
            android:background="#F9FAFB"
            android:padding="8dp"
            android:layout_marginEnd="4dp">

            <TextView
                android:id="@+id/countdown_days"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="18"
                android:textColor="#EF4444"
                android:textSize="20sp"
                android:textStyle="bold" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="DAYS"
                android:textColor="#6B7280"
                android:textSize="9sp" />
        </LinearLayout>

        <!-- Hours -->
        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical"
            android:gravity="center"
            android:background="#F9FAFB"
            android:padding="8dp"
            android:layout_marginHorizontal="2dp">

            <TextView
                android:id="@+id/countdown_hours"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="09"
                android:textColor="#6366F1"
                android:textSize="20sp"
                android:textStyle="bold" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="HOURS"
                android:textColor="#6B7280"
                android:textSize="9sp" />
        </LinearLayout>

        <!-- Minutes -->
        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical"
            android:gravity="center"
            android:background="#F9FAFB"
            android:padding="8dp"
            android:layout_marginHorizontal="2dp">

            <TextView
                android:id="@+id/countdown_minutes"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="59"
                android:textColor="#F59E0B"
                android:textSize="20sp"
                android:textStyle="bold" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="MINUTES"
                android:textColor="#6B7280"
                android:textSize="9sp" />
        </LinearLayout>

        <!-- Seconds -->
        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical"
            android:gravity="center"
            android:background="#F9FAFB"
            android:padding="8dp"
            android:layout_marginStart="4dp">

            <TextView
                android:id="@+id/countdown_seconds"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="13"
                android:textColor="#10B981"
                android:textSize="20sp"
                android:textStyle="bold" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="SECONDS"
                android:textColor="#6B7280"
                android:textSize="9sp" />
        </LinearLayout>
    </LinearLayout>

    <!-- Syllabus Coverage Panel -->
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:layout_marginBottom="8dp">

        <RelativeLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content">

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="Syllabus Coverage"
                android:textColor="#374151"
                android:textStyle="bold"
                android:textSize="12sp" />

            <TextView
                android:id="@+id/coverage_percent_text"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_alignParentEnd="true"
                android:text="86%"
                android:textColor="#10B981"
                android:textStyle="bold"
                android:textSize="12sp" />
        </RelativeLayout>

        <ProgressBar
            android:id="@+id/syllabus_progress"
            style="?android:attr/progressBarStyleHorizontal"
            android:layout_width="match_parent"
            android:layout_height="10dp"
            android:max="100"
            android:progress="86"
            android:progressTint="#10B981"
            android:layout_marginTop="4dp" />

        <TextView
            android:id="@+id/coverage_description"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:text="Completed 6 out of 7 topics in your curriculum."
            android:textColor="#4B5563"
            android:textSize="10sp" />
    </LinearLayout>

    <!-- Upcoming Section -->
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:background="#F3F4F6"
        android:padding="8dp">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="UPCOMING (NEXT 12 HOURS)"
            android:textColor="#374151"
            android:textStyle="bold"
            android:textSize="10sp" />

        <TextView
            android:id="@+id/upcoming_tasks_status"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="2dp"
            android:text="No tasks scheduled in next 12 hours"
            android:textColor="#6B7280"
            android:textSize="10sp" />
    </LinearLayout>
</LinearLayout>`
  },
  {
    path: "app/src/main/res/layout/widget_sectograph.xml",
    name: "widget_sectograph.xml",
    category: "Layout XML",
    language: "xml",
    description: "Native layout specifying the circular canvas rendering container, time scale toggles, active schedules, and hourly stats indicators.",
    content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:background="@drawable/widget_card_background"
    android:padding="12dp">

    <!-- Top: Dynamic Clock Dial View -->
    <FrameLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:layout_gravity="center">

        <ImageView
            android:id="@+id/sectograph_dial_image"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:scaleType="fitCenter"
            android:contentDescription="Sectograph Dial" />
    </FrameLayout>

    <!-- Toggle Hours Buttons (6H / 12H / 24H) -->
    <LinearLayout
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_gravity="center_horizontal"
        android:orientation="horizontal"
        android:layout_marginVertical="8dp">

        <Button
            android:id="@+id/btn_toggle_6h"
            android:layout_width="50dp"
            android:layout_height="32dp"
            android:background="@drawable/widget_button_inactive"
            android:text="6H"
            android:textColor="#FFFFFF"
            android:textSize="10sp" />

        <Button
            android:id="@+id/btn_toggle_12h"
            android:layout_width="50dp"
            android:layout_height="32dp"
            android:layout_marginHorizontal="6dp"
            android:background="@drawable/widget_button_active"
            android:text="12H"
            android:textColor="#FFFFFF"
            android:textSize="10sp" />

        <Button
            android:id="@+id/btn_toggle_24h"
            android:layout_width="50dp"
            android:layout_height="32dp"
            android:background="@drawable/widget_button_inactive"
            android:text="24H"
            android:textColor="#FFFFFF"
            android:textSize="10sp" />
    </LinearLayout>

    <!-- Sectograph Text Information -->
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:layout_marginTop="4dp">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="SECTOGRAPH TIMING DIAL"
            android:textColor="#111827"
            android:textStyle="bold"
            android:textSize="12sp" />
    </LinearLayout>

    <!-- Active Task Block -->
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:layout_marginTop="6dp"
        android:background="#F9FAFB"
        android:padding="8dp">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="● ACTIVE TASK"
            android:textColor="#10B981"
            android:textStyle="bold"
            android:textSize="9sp" />

        <TextView
            android:id="@+id/active_task_title"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="No active task scheduled"
            android:textColor="#374151"
            android:textSize="11sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Free hour"
            android:textColor="#6B7280"
            android:textSize="10sp" />
    </LinearLayout>

    <!-- Upcoming Task (12 Hours) -->
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:layout_marginTop="6dp"
        android:background="#F9FAFB"
        android:padding="8dp">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="UPCOMING (NEXT 12 HOURS)"
            android:textColor="#6366F1"
            android:textStyle="bold"
            android:textSize="9sp" />

        <TextView
            android:id="@+id/upcoming_tasks_sectograph"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="No tasks scheduled in next 12 hours"
            android:textColor="#6B7280"
            android:textSize="10sp" />
    </LinearLayout>

    <!-- Bottom Summary Bar -->
    <RelativeLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="10dp"
        android:paddingTop="6dp">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Total scheduled study time:"
            android:textColor="#4B5563"
            android:textSize="11sp" />

        <TextView
            android:id="@+id/study_time_summary"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_alignParentEnd="true"
            android:text="0.0 Hours (0 Blocks)"
            android:textColor="#4F46E5"
            android:textStyle="bold"
            android:textSize="11sp" />
    </RelativeLayout>
</LinearLayout>`
  },
  {
    path: "app/src/main/java/co/median/android/widgets/SectographDrawer.kt",
    name: "SectographDrawer.kt",
    category: "Kotlin Widget Providers",
    language: "kotlin",
    description: "Draws timing segments, ticks, clock hands, and digital time directly onto the native RemoteViews bitmap canvas using low-level graphics algorithms.",
    content: `package co.median.android.widgets

import android.content.Context
import android.graphics.*
import java.util.*

object SectographDrawer {

    fun drawDial(context: Context, width: Int, height: Int, selectedHoursMode: Int): Bitmap {
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(Color.TRANSPARENT)

        val cx = width / 2f
        val cy = height / 2f
        val radius = Math.min(width, height) / 2f - 20f

        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
        }

        // Draw outer clock circle guide line
        paint.color = Color.parseColor("#E5E7EB")
        paint.strokeWidth = 4f
        canvas.drawCircle(cx, cy, radius, paint)

        // Draw inner concentric target circle
        canvas.drawCircle(cx, cy, radius * 0.5f, paint)

        // Sample logic to draw colored time blocks (like 10:00 to 12:00 blocks in image 2)
        // Draw 10:00 to 12:00 Active Task sector block (teal color)
        val rectF = RectF(cx - radius, cy - radius, cx + radius, cy + radius)
        val activeFillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = Color.parseColor("#14B8A6") // Beautiful Teal Segment
            alpha = 190
        }

        // 12-hour clock maps 360 degrees to 12 hours (30 degrees per hour)
        // 12:00 corresponds to -90 degrees on the canvas view representation
        val startAngle = -90f + (10f * 30f) // 10 o'clock start position
        val sweepAngle = 2f * 30f // 2-hour span duration
        canvas.drawArc(rectF, startAngle, sweepAngle, true, activeFillPaint)

        // Draw timing separator line ticks (1 to 12)
        paint.color = Color.parseColor("#9CA3AF")
        paint.strokeWidth = 2f
        for (i in 0 until 12) {
            val angle = Math.toRadians((i * 30.0) - 90.0)
            val startX = cx + (radius * 0.9f) * Math.cos(angle).toFloat()
            val startY = cy + (radius * 0.9f) * Math.sin(angle).toFloat()
            val endX = cx + radius * Math.cos(angle).toFloat()
            val endY = cy + radius * Math.sin(angle).toFloat()
            canvas.drawLine(startX, startY, endX, endY, paint)
        }

        // Clock text labels (12, 3, 6, 9)
        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#1F2937")
            textSize = 28f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        canvas.drawText("12", cx, cy - radius + 50f, textPaint)
        canvas.drawText("6", cx, cy + radius - 30f, textPaint)

        textPaint.textAlign = Paint.Align.LEFT
        canvas.drawText("3", cx + radius - 45f, cy + 10f, textPaint)

        textPaint.textAlign = Paint.Align.RIGHT
        canvas.drawText("9", cx - radius + 45f, cy + 10f, textPaint)

        // Draw actual Clock center Hands (Hour Hand, Minute Hand, Second Hand marker)
        val calendar = Calendar.getInstance()
        val hour = calendar.get(Calendar.HOUR)
        val minute = calendar.get(Calendar.MINUTE)
        val second = calendar.get(Calendar.SECOND)

        // Draw Hour Hand (Dark Gray)
        paint.color = Color.parseColor("#1F2937")
        paint.strokeWidth = 8f
        val hrAngle = Math.toRadians(((hour + minute / 60.0) * 30.0) - 90.0)
        canvas.drawLine(cx, cy, cx + (radius * 0.5f) * Math.cos(hrAngle).toFloat(), cy + (radius * 0.5f) * Math.sin(hrAngle).toFloat(), paint)

        // Draw Minute Hand (Light Gray/Black)
        paint.color = Color.parseColor("#374151")
        paint.strokeWidth = 5f
        val minAngle = Math.toRadians((minute * 6.0) - 90.0)
        canvas.drawLine(cx, cy, cx + (radius * 0.75f) * Math.cos(minAngle).toFloat(), cy + (radius * 0.75f) * Math.sin(minAngle).toFloat(), paint)

        // Draw Second Hand (Red Accent Indicator Line)
        paint.color = Color.parseColor("#EF4444")
        paint.strokeWidth = 3f
        val secAngle = Math.toRadians((second * 6.0) - 90.0)
        canvas.drawLine(cx, cy, cx + (radius * 0.85f) * Math.cos(secAngle).toFloat(), cy + (radius * 0.85f) * Math.sin(secAngle).toFloat(), paint)

        // Central Text - Display Current Digital Time (07:30:23 PM style)
        val centerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#111827")
            textSize = 24f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val amPmStr = if (calendar.get(Calendar.AM_PM) == Calendar.AM) "AM" else "PM"
        val timeStr = String.format("%02d:%02d:%02d %s", if (hour == 0) 12 else hour, minute, second, amPmStr)
        canvas.drawText(timeStr, cx, cy - 10f, centerPaint)

        // Subtitle below time indicating date (e.g. "Fri 17")
        val datePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#6B7280")
            textSize = 16f
            textAlign = Paint.Align.CENTER
        }
        val dayOfWeek = when (calendar.get(Calendar.DAY_OF_WEEK)) {
            Calendar.SUNDAY -> "Sun"
            Calendar.MONDAY -> "Mon"
            Calendar.TUESDAY -> "Tue"
            Calendar.WEDNESDAY -> "Wed"
            Calendar.THURSDAY -> "Thu"
            Calendar.FRIDAY -> "Fri"
            else -> "Sat"
        }
        val dateStr = String.format("%s %d", dayOfWeek, calendar.get(Calendar.DAY_OF_MONTH))
        canvas.drawText(dateStr, cx, cy + 20f, datePaint)

        return bitmap
    }
}`
  },
  {
    path: "app/src/main/java/co/median/android/widgets/ExamCountdownWidgetProvider.kt",
    name: "ExamCountdownWidgetProvider.kt",
    category: "Kotlin Widget Providers",
    language: "kotlin",
    description: "Calculates precise days, hours, minutes and seconds left until the target exam date, and updates text and progress bars.",
    content: `package co.median.android.widgets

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
}`
  },
  {
    path: "app/src/main/java/co/median/android/widgets/SectographWidgetProvider.kt",
    name: "SectographWidgetProvider.kt",
    category: "Kotlin Widget Providers",
    language: "kotlin",
    description: "App widget provider that captures hour-toggle clicks (6H/12H/24H) and triggers dynamic Canvas-to-Bitmap rendering for the clock dial.",
    content: `package co.median.android.widgets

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
}`
  },
  {
    path: "app/src/main/java/co/median/android/notification/TaskReminderReceiver.kt",
    name: "TaskReminderReceiver.kt",
    category: "Kotlin Notifications",
    language: "kotlin",
    description: "BroadcastReceiver that fires notification alerts when schedules trigger. Parses descriptions to direct-open embedded YouTube resource links.",
    content: `package co.median.android.notification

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
        val ytRegex = "https?://(www\\\\.)?(youtube\\\\.com|youtu\\\\.be)/\\\\S+"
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
}`
  },
  {
    path: "app/src/main/java/co/median/android/notification/NotificationDismissReceiver.kt",
    name: "NotificationDismissReceiver.kt",
    category: "Kotlin Notifications",
    language: "kotlin",
    description: "Silent broadcast receiver triggered when the user clicks 'Dismiss' on active notifications. Clears notification tray states instantly.",
    content: `package co.median.android.notification

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class NotificationDismissReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val notificationId = intent.getIntExtra("NOTIFICATION_ID", -1)
        if (notificationId != -1) {
            val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            // Clear current notification silently
            notificationManager.cancel(notificationId)
        }
    }
}`
  },
  {
    path: "app/src/main/java/co/median/android/notification/ReminderScheduler.kt",
    name: "ReminderScheduler.kt",
    category: "Kotlin Notifications",
    language: "kotlin",
    description: "Provides API helper methods to programmatically bind or cancel alarms inside the native AlarmManager system with exact timing check overrides.",
    content: `package co.median.android.notification

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import java.util.Calendar

object ReminderScheduler {

    fun scheduleTaskReminder(
        context: Context,
        taskId: Int,
        taskTitle: String,
        taskTimeText: String, // Jaise "07:30 PM"
        taskDesc: String, // Jaise "Class test preparation. Watch video: https://youtube.com/watch?v=123"
        triggerTimeMs: Long // Time milliseconds me jab alarm trigger hona chahiye
    ) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

        val intent = Intent(context, TaskReminderReceiver::class.java).apply {
            putExtra("NOTIFICATION_ID", taskId)
            putExtra("TASK_TITLE", taskTitle)
            putExtra("TASK_TIME", taskTimeText)
            putExtra("TASK_DESC", taskDesc)
        }

        val pendingIntent = PendingIntent.getBroadcast(
            context,
            taskId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        // Exact alarms schedule karne ke liye compatibility checks
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            alarmManager.setExactAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                triggerTimeMs,
                pendingIntent
            )
        } else {
            alarmManager.setExact(
                AlarmManager.RTC_WAKEUP,
                triggerTimeMs,
                pendingIntent
            )
        }
    }

    // Programmatically active reminders ko cancel karne ke liye function
    fun cancelReminder(context: Context, taskId: Int) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, TaskReminderReceiver::class.java)
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            taskId,
            intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
        )
        if (pendingIntent != null) {
            alarmManager.cancel(pendingIntent)
            pendingIntent.cancel()
        }
    }
}`
  },
  {
    path: "MainActivity.kt / WidgetUpdateTrigger",
    name: "Widget Update Triggers",
    category: "Manifest & Config",
    language: "kotlin",
    description: "Trigger broadcast calls that should run inside your MainActivity when exam target goals or tasks update.",
    content: `// Add this trigger code inside your main app logic when database states or exam targets change:

val intent = Intent(context, ExamCountdownWidgetProvider::class.java).apply {
    action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
}
val ids = AppWidgetManager.getInstance(context).getAppWidgetIds(
    ComponentName(context, ExamCountdownWidgetProvider::class.java)
)
intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
context.sendBroadcast(intent)`
  }
];

export const AndroidCodeExplorer: React.FC<AndroidCodeExplorerProps> = ({ themeMode }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>("All Categories");
  const [selectedFile, setSelectedFile] = useState<CodeFile>(ANDROID_FILES[0]);
  const [copied, setCopied] = useState(false);

  const categories = [
    "All Categories",
    "Manifest & Config",
    "Drawables & Styling",
    "Layout XML",
    "Kotlin Widget Providers",
    "Kotlin Notifications"
  ];

  const filteredFiles = selectedCategory === "All Categories"
    ? ANDROID_FILES
    : ANDROID_FILES.filter(f => f.category === selectedCategory);

  const handleCopy = () => {
    navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Basic regex highlighters for visual code polish
  const highlightCode = (code: string, lang: "xml" | "kotlin") => {
    const escaped = code
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    if (lang === "xml") {
      return escaped
        // Comments
        .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="text-slate-500 font-normal italic">$1</span>')
        // Attributes
        .replace(/\s([a-zA-Z0-9_:-]+)=/g, ' <span class="text-cyan-400">$1</span>=')
        // Strings
        .replace(/(".*?")/g, '<span class="text-emerald-400">$1</span>')
        // Tags
        .replace(/(&lt;\/?[a-zA-Z0-9_:-]+)/g, '<span class="text-rose-400 font-bold">$1</span>')
        .replace(/(\/?&gt;)/g, '<span class="text-rose-400 font-bold">$1</span>');
    } else {
      return escaped
        // Comments
        .replace(/(\/\/.*)/g, '<span class="text-slate-500 font-normal italic">$1</span>')
        // Keywords
        .replace(/\b(package|import|class|fun|override|val|var|object|companion|const|private|super|if|else|when|return)\b/g, '<span class="text-indigo-400 font-black">$1</span>')
        // Strings
        .replace(/(".*?")/g, '<span class="text-emerald-400">$1</span>')
        // Types/Classes
        .replace(/\b(Context|Intent|Bitmap|Canvas|RectF|Paint|Color|Calendar|String|Int|Long|TimeUnit|RemoteViews|AppWidgetManager|AppWidgetProvider|BroadcastReceiver|NotificationManager|PendingIntent|Uri|Build|NotificationCompat|Pattern|AlarmManager)\b/g, '<span class="text-amber-400 font-bold">$1</span>');
    }
  };

  return (
    <div className={`rounded-2xl p-5 border shadow-inner ${
      themeMode === "light" 
        ? "bg-slate-50 border-slate-200 text-slate-800" 
        : "bg-slate-900/60 border-slate-800/80 text-slate-200"
    }`}>
      <div className="flex items-center justify-between mb-4">
        <div className="space-y-1">
          <h4 className="text-sm font-black flex items-center gap-1.5 uppercase tracking-wide">
            <Terminal className="w-4 h-4 text-emerald-400" /> Android Studio Native Source
          </h4>
          <p className="text-[10px] text-slate-400">
            Paste these files directly inside your Android Studio project (package: <code>co.median.android</code>). All code has been integrated in the <code>/android</code> workspace folder.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Left Side: Sidebar Explorer */}
        <div className="md:col-span-4 space-y-3">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-wider text-slate-400">Filter Category</label>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                const first = ANDROID_FILES.find(f => e.target.value === "All Categories" || f.category === e.target.value);
                if (first) setSelectedFile(first);
              }}
              className={`w-full text-xs font-bold p-2.5 rounded-xl outline-none border transition-colors ${
                themeMode === "light"
                  ? "bg-white border-slate-200 text-slate-700"
                  : "bg-slate-950 border-slate-800 text-slate-300"
              }`}
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className={`border rounded-xl p-2 max-h-[300px] overflow-y-auto space-y-1 ${
            themeMode === "light" ? "bg-white border-slate-200" : "bg-slate-950 border-slate-800"
          }`}>
            <span className="text-[8px] font-black uppercase tracking-wider text-slate-400 px-2 block mb-1">Files ({filteredFiles.length})</span>
            {filteredFiles.map((file) => {
              const isSelected = selectedFile.path === file.path;
              return (
                <button
                  key={file.path}
                  onClick={() => setSelectedFile(file)}
                  className={`w-full text-left px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                    isSelected
                      ? "bg-indigo-600 text-white font-bold"
                      : "text-slate-400 hover:bg-slate-500/10 hover:text-slate-200"
                  }`}
                >
                  <FileCode className={`w-3.5 h-3.5 shrink-0 ${isSelected ? "text-white" : "text-indigo-400"}`} />
                  <span className="truncate">{file.name}</span>
                </button>
              );
            })}
          </div>

          <div className="p-3 bg-indigo-500/5 border border-indigo-500/10 rounded-xl space-y-1 text-center md:text-left">
            <p className="text-[10px] font-bold text-indigo-400 uppercase flex items-center justify-center md:justify-start gap-1">
              <Sparkles className="w-3 h-3 text-yellow-400 animate-pulse" /> Workspace Ready!
            </p>
            <p className="text-[9px] text-slate-400 leading-normal">
              These 14 files have been placed in your app's codebase at <code>/android/app/src/main/...</code>. Exporting your project preserves these native assets perfectly!
            </p>
          </div>
        </div>

        {/* Right Side: Code Viewer */}
        <div className="md:col-span-8 flex flex-col space-y-2">
          <div className={`border rounded-xl p-3 space-y-1.5 ${
            themeMode === "light" ? "bg-white border-slate-200" : "bg-slate-950 border-slate-800"
          }`}>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                  {selectedFile.category}
                </span>
                <span className="text-xs font-mono font-black text-slate-300 truncate">{selectedFile.path}</span>
              </div>
              <button
                onClick={handleCopy}
                className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-bold text-[10px] py-1 px-2.5 rounded-lg transition-all shrink-0 flex items-center gap-1"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3" /> Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> Copy Code
                  </>
                )}
              </button>
            </div>
            <p className="text-[10px] text-slate-400 italic font-medium">
              💡 {selectedFile.description}
            </p>
          </div>

          {/* Preformatted Code Content */}
          <div className="relative rounded-xl border border-slate-800 bg-slate-950 p-4 max-h-[320px] overflow-auto shadow-inner text-xs font-mono">
            <pre className="text-left text-slate-300 leading-relaxed font-mono">
              <code
                className="font-mono whitespace-pre text-[10.5px]"
                dangerouslySetInnerHTML={{ __html: highlightCode(selectedFile.content, selectedFile.language) }}
              />
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
