import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/error/exceptions.dart';
import 'package:mobile/core/network/dio_client.dart';
import 'package:mobile/features/schedule/data/datasources/schedule_remote_datasource.dart';

void main() {
  test('Without a server the app reports an error instead of made-up talks', () async {
    // Port 1 refuses connections
    final source = ScheduleRemoteDataSourceImpl(
      dioClient: DioClient(customBaseUrl: 'http://127.0.0.1:1'),
    );

    await expectLater(source.getCurrentConference(), throwsA(isA<NetworkException>()));
    await expectLater(source.getConferenceTalks(conferenceId: 1), throwsA(isA<NetworkException>()));
    await expectLater(source.getTalkDetail(1), throwsA(isA<NetworkException>()));
    expect(source.isBackendConnected, isFalse);
  });
}
