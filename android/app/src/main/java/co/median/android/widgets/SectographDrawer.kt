package co.median.android.widgets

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
}
