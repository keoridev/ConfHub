import 'package:intl/intl.dart';

class DateFormatter {
  DateFormatter._();

  static final DateFormat _timeFormat = DateFormat('HH:mm');
  static final DateFormat _dateFormat = DateFormat('d MMMM', 'ru');
  static final DateFormat _dateTimeFormat = DateFormat('d MMMM, HH:mm', 'ru');

  /// The conference runs in Bishkek (UTC+6, no daylight saving), so its times are
  /// shown in Bishkek time whatever time zone the phone is set to.
  /// Use the result only to read fields or format; compare original instants.
  static DateTime toBishkek(DateTime dateTime) =>
      dateTime.toUtc().add(const Duration(hours: 6));

  /// Calendar days from [from] to [to] in Bishkek: 0 is the same day, 1 is tomorrow
  static int calendarDaysBetween(DateTime from, DateTime to) {
    final a = toBishkek(from);
    final b = toBishkek(to);
    return DateTime.utc(b.year, b.month, b.day)
        .difference(DateTime.utc(a.year, a.month, a.day))
        .inDays;
  }

  static bool isSameDay(DateTime a, DateTime b) => calendarDaysBetween(a, b) == 0;

  /// Formats [DateTime] or ISO string to "10:30"
  static String formatTime(DateTime? dateTime) {
    if (dateTime == null) return '--:--';
    return _timeFormat.format(toBishkek(dateTime));
  }

  /// Formats time range: "10:30 — 11:15"
  static String formatTimeRange(DateTime? start, DateTime? end) {
    if (start == null && end == null) return 'Время уточняется';
    if (start != null && end == null) return 'Начало в ${formatTime(start)}';
    if (start == null) return 'До ${formatTime(end)}';
    return '${formatTime(start)} — ${formatTime(end)}';
  }

  /// Formats date: "20 октября"
  static String formatDate(DateTime? dateTime) {
    if (dateTime == null) return '';
    try {
      return _dateFormat.format(toBishkek(dateTime));
    } catch (_) {
      final d = toBishkek(dateTime);
      return '${d.day}.${d.month}';
    }
  }

  /// Formats full: "20 октября, 10:30"
  static String formatDateTime(DateTime? dateTime) {
    if (dateTime == null) return '';
    try {
      return _dateTimeFormat.format(toBishkek(dateTime));
    } catch (_) {
      final d = toBishkek(dateTime);
      return '${d.day}.${d.month} ${formatTime(dateTime)}';
    }
  }

  /// Safely parse ISO 8601 string
  static DateTime? parseIso(String? isoString) {
    if (isoString == null || isoString.trim().isEmpty) return null;
    try {
      return DateTime.parse(isoString);
    } catch (_) {
      return null;
    }
  }
}
