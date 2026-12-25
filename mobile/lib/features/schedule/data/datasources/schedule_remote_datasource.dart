import 'dart:developer' as developer;
import '../../../../core/constants/api_constants.dart';
import '../../../../core/error/exceptions.dart';
import '../../../../core/network/dio_client.dart';
import '../models/conference_model.dart';
import '../models/section_model.dart';
import '../models/room_model.dart';
import '../models/talk_model.dart';

abstract class ScheduleRemoteDataSource {
  Future<ConferenceModel> getCurrentConference();
  Future<List<SectionModel>> getSections({int? conferenceId});
  Future<List<RoomModel>> getRooms({int? conferenceId});
  Future<List<TalkModel>> getConferenceTalks({
    required int conferenceId,
    int? sectionId,
    String? query,
    String? tag,
  });
  Future<TalkModel> getTalkDetail(int talkId);
  bool get isBackendConnected;
}

class ScheduleRemoteDataSourceImpl implements ScheduleRemoteDataSource {
  final DioClient dioClient;
  bool _isBackendConnected = false;

  ScheduleRemoteDataSourceImpl({required this.dioClient});

  @override
  bool get isBackendConnected => _isBackendConnected;

  @override
  Future<ConferenceModel> getCurrentConference() async {
    try {
      final response = await dioClient.get(ApiConstants.currentConference);
      if (response.data is Map<String, dynamic>) {
        _isBackendConnected = true;
        return ConferenceModel.fromJson(response.data as Map<String, dynamic>);
      }
      throw const ServerException(message: 'Неверный формат ответа конференции');
    } catch (e) {
      _isBackendConnected = false;
      developer.log('[ScheduleDS] Conference request failed: $e');
      rethrow;
    }
  }

  @override
  Future<List<SectionModel>> getSections({int? conferenceId}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (conferenceId != null) {
        queryParams['conferenceId'] = conferenceId;
      }
      final response = await dioClient.get(
        ApiConstants.sections,
        queryParameters: queryParams,
      );

      if (response.data is List) {
        return (response.data as List)
            .map((item) => SectionModel.fromJson(item as Map<String, dynamic>))
            .toList();
      }
      throw const ServerException(message: 'Неверный формат списка секций');
    } catch (e) {
      developer.log('[ScheduleDS] Sections request failed: $e');
      rethrow;
    }
  }

  @override
  Future<List<RoomModel>> getRooms({int? conferenceId}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (conferenceId != null) {
        queryParams['conferenceId'] = conferenceId;
      }
      final response = await dioClient.get(
        ApiConstants.rooms,
        queryParameters: queryParams,
      );

      if (response.data is List) {
        return (response.data as List)
            .map((item) => RoomModel.fromJson(item as Map<String, dynamic>))
            .toList();
      }
      throw const ServerException(message: 'Неверный формат списка аудиторий');
    } catch (e) {
      developer.log('[ScheduleDS] Rooms request failed: $e');
      rethrow;
    }
  }

  @override
  Future<List<TalkModel>> getConferenceTalks({
    required int conferenceId,
    int? sectionId,
    String? query,
    String? tag,
  }) async {
    try {
      final queryParams = <String, dynamic>{
        'status': 'approved',
      };
      if (sectionId != null) queryParams['sectionId'] = sectionId;
      if (query != null && query.trim().isNotEmpty) queryParams['q'] = query.trim();
      if (tag != null && tag.trim().isNotEmpty) queryParams['tag'] = tag.trim();

      final response = await dioClient.get(
        ApiConstants.conferenceTalks(conferenceId),
        queryParameters: queryParams,
      );

      if (response.data is List) {
        _isBackendConnected = true;
        final talks = (response.data as List)
            .map((item) => TalkModel.fromJson(item as Map<String, dynamic>))
            .toList();
        return talks;
      }
      throw const ServerException(message: 'Неверный формат списка докладов');
    } catch (e) {
      _isBackendConnected = false;
      developer.log('[ScheduleDS] Talks request failed: $e');
      rethrow;
    }
  }

  @override
  Future<TalkModel> getTalkDetail(int talkId) async {
    final response = await dioClient.get(ApiConstants.talkDetail(talkId));
    if (response.data is Map<String, dynamic>) {
      return TalkModel.fromJson(response.data as Map<String, dynamic>);
    }
    throw const ServerException(message: 'Неверный формат доклада');
  }
}
