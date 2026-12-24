import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/utils/date_formatter.dart';
import 'package:mobile/core/utils/time_status_helper.dart';

void main() {
  test('Times are shown in Bishkek whatever the phone time zone is', () {
    // 10:00 in Bishkek, as the backend sends it
    final start = DateFormatter.parseIso('2026-11-10T04:00:00Z');
    final sameInLocal = start!.toLocal();

    expect(DateFormatter.formatTime(start), '10:00');
    expect(DateFormatter.formatTime(sameInLocal), '10:00');
  });

  test('Days are compared by the Bishkek calendar', () {
    final lateEvening = DateTime.parse('2026-11-10T17:30:00Z'); // 23:30, 10 November
    final afterMidnight = DateTime.parse('2026-11-10T18:30:00Z'); // 00:30, 11 November

    expect(DateFormatter.isSameDay(lateEvening, afterMidnight), isFalse);
    expect(DateFormatter.calendarDaysBetween(lateEvening, afterMidnight), 1);
  });

  test('A talk less than 24 hours away on the next day is "tomorrow"', () {
    final status = TimeStatusHelper.calculateStatus(
      startTime: DateTime.parse('2026-11-11T04:00:00Z'),
      endTime: null,
      currentTime: DateTime.parse('2026-11-10T14:00:00Z'),
    );

    expect(status.label, 'Завтра в 10:00');
  });
}
