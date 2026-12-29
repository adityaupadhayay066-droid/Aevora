const sequelize = require('../config/db');

const User = require('./User');
const Trip = require('./Trip');
const Route = require('./Route');
const Booking = require('./Booking');
const Transport = require('./Transport');
const Analytics = require('./Analytics');
const Station = require('./Station');
const Session = require('./Session');
const OtpVerification = require('./OtpVerification');
const LoginHistory = require('./LoginHistory');
const CarbonEmission = require('./CarbonEmission');
const FoodRecommendation = require('./FoodRecommendation');
const AdminLog = require('./AdminLog');
const SecurityAlert = require('./SecurityAlert');
const RefreshToken = require('./RefreshToken');
const ChatbotKnowledge = require('./ChatbotKnowledge');
const ChatHistory = require('./ChatHistory');
const Train = require('./Train');
const TrainSchedule = require('./TrainSchedule');
const TrainFare = require('./TrainFare');
const Coupon = require('./Coupon');
const SearchAnalytics = require('./SearchAnalytics');
const FavoriteRoute = require('./FavoriteRoute');
const UserLoyalty = require('./UserLoyalty');
const UserSecurity = require('./UserSecurity');
const UserPasskey = require('./UserPasskey');
const Announcement = require('./Announcement');
const Transaction = require('./Transaction');
const PaymentLog = require('./PaymentLog');
const SupportTicket = require('./SupportTicket');
const SupportMessage = require('./SupportMessage');
const SupportAttachment = require('./SupportAttachment');
const LiveTrainStatus = require('./LiveTrainStatus');
const SosAlert = require('./SosAlert');
const AiPrediction = require('./AiPrediction');
const FareForecast = require('./FareForecast');
const DelayPrediction = require('./DelayPrediction');
const OccupancyPrediction = require('./OccupancyPrediction');
const CrowdPrediction = require('./CrowdPrediction');
const RecommendationLog = require('./RecommendationLog');
const ModelMetric = require('./ModelMetric');
const KnowledgeDocument = require('./KnowledgeDocument');
const DocumentChunk = require('./DocumentChunk');
const Embedding = require('./Embedding');
const AiQuery = require('./AiQuery');
const VoiceLog = require('./VoiceLog');
const StationModel = require('./StationModel');
const UserActivityLog = require('./UserActivityLog');
const Destination = require('./Destination');
const Report = require('./Report');
const AdminNotification = require('./AdminNotification');
const HotelReservation = require('./HotelReservation');
const ProcessedWebhookEvent = require('./ProcessedWebhookEvent');
const IdempotencyKey = require('./IdempotencyKey');
const BookingEvent = require('./BookingEvent');
const Wallet = require('./Wallet');
const WalletTransaction = require('./WalletTransaction');
const City = require('./City');
const TransportOperator = require('./TransportOperator');
const TransportRoute = require('./TransportRoute');
const TransportService = require('./TransportService');
const TransportStop = require('./TransportStop');
const TransportFare = require('./TransportFare');
const TransportBooking = require('./TransportBooking');
const TravelDataSource = require('./TravelDataSource');
const TravelRouteReference = require('./TravelRouteReference');
const TravelRouteLeg = require('./TravelRouteLeg');
const TravelTransportOption = require('./TravelTransportOption');
const DatasetImportLog = require('./DatasetImportLog');
const DataValidationIssue = require('./DataValidationIssue');
const State = require('./State');
const Hotel = require('./Hotel');
const HotelAmenity = require('./HotelAmenity');
const HotelRoomType = require('./HotelRoomType');
const DestinationActivity = require('./DestinationActivity');
const DestinationSeason = require('./DestinationSeason');
const DestinationImage = require('./DestinationImage');


// Relationships

// User has many Trips (1:N)
User.hasMany(Trip, { foreignKey: 'user_id', onDelete: 'CASCADE' });
Trip.belongsTo(User, { foreignKey: 'user_id' });

// User has many HotelReservations (1:N)
User.hasMany(HotelReservation, { foreignKey: 'user_id', onDelete: 'CASCADE' });
HotelReservation.belongsTo(User, { foreignKey: 'user_id' });

// User has many Bookings (1:N)
User.hasMany(Booking, { foreignKey: 'user_id', onDelete: 'CASCADE' });
Booking.belongsTo(User, { foreignKey: 'user_id' });

// User has one Analytics (1:1)
User.hasOne(Analytics, { foreignKey: 'user_id', onDelete: 'CASCADE' });
Analytics.belongsTo(User, { foreignKey: 'user_id' });

// User has many Sessions (1:N)
User.hasMany(Session, { foreignKey: 'user_id', onDelete: 'CASCADE' });
Session.belongsTo(User, { foreignKey: 'user_id' });

// User has many OTP Verifications (1:N)
User.hasMany(OtpVerification, { foreignKey: 'user_id', onDelete: 'CASCADE' });
OtpVerification.belongsTo(User, { foreignKey: 'user_id' });

// User has many Login Histories (1:N)
User.hasMany(LoginHistory, { foreignKey: 'user_id', onDelete: 'CASCADE' });
LoginHistory.belongsTo(User, { foreignKey: 'user_id' });

// User has many Carbon Emissions (1:N)
User.hasMany(CarbonEmission, { foreignKey: 'user_id', onDelete: 'CASCADE' });
CarbonEmission.belongsTo(User, { foreignKey: 'user_id' });

// Security and Auditing Relationships
User.hasMany(AdminLog, { foreignKey: 'admin_id', onDelete: 'CASCADE' });
AdminLog.belongsTo(User, { foreignKey: 'admin_id' });

User.hasMany(SecurityAlert, { foreignKey: 'user_id', onDelete: 'CASCADE' });
SecurityAlert.belongsTo(User, { foreignKey: 'user_id' });

// Wallet Relationships
User.hasOne(Wallet, { foreignKey: 'user_id', onDelete: 'CASCADE' });
Wallet.belongsTo(User, { foreignKey: 'user_id' });
Wallet.hasMany(WalletTransaction, { foreignKey: 'wallet_id', onDelete: 'CASCADE' });
WalletTransaction.belongsTo(Wallet, { foreignKey: 'wallet_id' });
User.hasMany(WalletTransaction, { foreignKey: 'user_id', onDelete: 'CASCADE' });
WalletTransaction.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(RefreshToken, { foreignKey: 'user_id', onDelete: 'CASCADE' });
RefreshToken.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(ChatHistory, { foreignKey: 'user_id', onDelete: 'CASCADE' });
ChatHistory.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(SosAlert, { foreignKey: 'user_id', onDelete: 'CASCADE' });
SosAlert.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(UserActivityLog, { foreignKey: 'user_id', onDelete: 'CASCADE' });
UserActivityLog.belongsTo(User, { foreignKey: 'user_id' });

// Trip has many Routes (1:N)
Trip.hasMany(Route, { foreignKey: 'trip_id', onDelete: 'CASCADE' });
Route.belongsTo(Trip, { foreignKey: 'trip_id' });

// Trip has one Booking (1:1)
Trip.hasOne(Booking, { foreignKey: 'trip_id', onDelete: 'CASCADE' });
Booking.belongsTo(Trip, { foreignKey: 'trip_id' });

// Trip has one Carbon Emission (1:1)
Trip.hasOne(CarbonEmission, { foreignKey: 'trip_id', onDelete: 'CASCADE' });
CarbonEmission.belongsTo(Trip, { foreignKey: 'trip_id' });

// Train Relationships
Train.hasMany(TrainSchedule, { foreignKey: 'train_number', sourceKey: 'train_number' });
TrainSchedule.belongsTo(Train, { foreignKey: 'train_number', targetKey: 'train_number' });

Train.hasOne(LiveTrainStatus, { foreignKey: 'train_number', sourceKey: 'train_number' });
LiveTrainStatus.belongsTo(Train, { foreignKey: 'train_number', targetKey: 'train_number' });

Train.hasMany(TrainFare, { foreignKey: 'train_number', sourceKey: 'train_number' });
TrainFare.belongsTo(Train, { foreignKey: 'train_number', targetKey: 'train_number' });

// Station and TrainSchedule Relationships
Station.hasMany(TrainSchedule, { foreignKey: 'station_code', sourceKey: 'station_code', constraints: false });
TrainSchedule.belongsTo(Station, { foreignKey: 'station_code', targetKey: 'station_code', constraints: false });

// Search Analytics Relationships
User.hasMany(SearchAnalytics, { foreignKey: 'user_id', onDelete: 'SET NULL' });
SearchAnalytics.belongsTo(User, { foreignKey: 'user_id' });

// User Favorite routes (1:N)
User.hasMany(FavoriteRoute, { foreignKey: 'user_id', onDelete: 'CASCADE' });
FavoriteRoute.belongsTo(User, { foreignKey: 'user_id' });

// User Loyalty profile (1:1)
User.hasOne(UserLoyalty, { foreignKey: 'user_id', onDelete: 'CASCADE' });
UserLoyalty.belongsTo(User, { foreignKey: 'user_id' });

// User Security profile (1:1)
User.hasOne(UserSecurity, { foreignKey: 'user_id', onDelete: 'CASCADE' });
UserSecurity.belongsTo(User, { foreignKey: 'user_id' });

// User Passkeys (1:N)
User.hasMany(UserPasskey, { foreignKey: 'user_id', onDelete: 'CASCADE' });
UserPasskey.belongsTo(User, { foreignKey: 'user_id' });

// User creates Announcements (1:N)
User.hasMany(Announcement, { foreignKey: 'created_by', onDelete: 'CASCADE' });
Announcement.belongsTo(User, { foreignKey: 'created_by' });

// Payment / Transaction Relationships
Booking.hasOne(Transaction, { foreignKey: 'booking_id', onDelete: 'CASCADE' });
Transaction.belongsTo(Booking, { foreignKey: 'booking_id' });

User.hasMany(Transaction, { foreignKey: 'user_id', onDelete: 'CASCADE' });
Transaction.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(PaymentLog, { foreignKey: 'user_id', onDelete: 'CASCADE' });
PaymentLog.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(SupportTicket, { foreignKey: 'user_id', onDelete: 'CASCADE' });
SupportTicket.belongsTo(User, { foreignKey: 'user_id' });

SupportTicket.hasMany(SupportMessage, { foreignKey: 'ticket_id', onDelete: 'CASCADE' });
SupportMessage.belongsTo(SupportTicket, { foreignKey: 'ticket_id' });

SupportTicket.hasMany(SupportAttachment, { foreignKey: 'ticket_id', onDelete: 'CASCADE' });
SupportAttachment.belongsTo(SupportTicket, { foreignKey: 'ticket_id' });

// Add sender relationship for User side
User.hasMany(SupportMessage, { foreignKey: 'sender_id', constraints: false });
SupportMessage.belongsTo(User, { foreignKey: 'sender_id', constraints: false });

// AI Relationships
User.hasMany(AiPrediction, { foreignKey: 'user_id', onDelete: 'SET NULL' });
AiPrediction.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(RecommendationLog, { foreignKey: 'user_id', onDelete: 'SET NULL' });
RecommendationLog.belongsTo(User, { foreignKey: 'user_id' });

Station.hasMany(CrowdPrediction, { foreignKey: 'station_code', sourceKey: 'station_code', onDelete: 'CASCADE' });
CrowdPrediction.belongsTo(Station, { foreignKey: 'station_code', targetKey: 'station_code' });

// RAG and Voice Relationships
User.hasMany(AiQuery, { foreignKey: 'user_id', onDelete: 'SET NULL' });
AiQuery.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(VoiceLog, { foreignKey: 'user_id', onDelete: 'SET NULL' });
VoiceLog.belongsTo(User, { foreignKey: 'user_id' });

KnowledgeDocument.hasMany(DocumentChunk, { foreignKey: 'document_id', onDelete: 'CASCADE' });
DocumentChunk.belongsTo(KnowledgeDocument, { foreignKey: 'document_id' });

User.hasMany(Report, { foreignKey: 'user_id', onDelete: 'SET NULL' });
Report.belongsTo(User, { foreignKey: 'user_id' });

DocumentChunk.hasOne(Embedding, { foreignKey: 'chunk_id', onDelete: 'CASCADE' });
Embedding.belongsTo(DocumentChunk, { foreignKey: 'chunk_id' });

// Organization, API Key & B2B Usage telemetry
const Organization = require('./Organization');
const ApiKey = require('./ApiKey');
const ApiUsageLog = require('./ApiUsageLog');
const Story = require('./Story');
const NewsletterSubscriber = require('./NewsletterSubscriber');

User.hasMany(Organization, { foreignKey: 'owner_id', onDelete: 'CASCADE' });
Organization.belongsTo(User, { foreignKey: 'owner_id' });

Organization.hasMany(ApiKey, { foreignKey: 'org_id', onDelete: 'CASCADE' });
ApiKey.belongsTo(Organization, { foreignKey: 'org_id' });

Organization.hasMany(ApiUsageLog, { foreignKey: 'org_id', onDelete: 'CASCADE' });
ApiUsageLog.belongsTo(Organization, { foreignKey: 'org_id' });

ApiKey.hasMany(ApiUsageLog, { foreignKey: 'api_key_id', onDelete: 'SET NULL' });
ApiUsageLog.belongsTo(ApiKey, { foreignKey: 'api_key_id' });

// Transport Search System Relationships
City.hasMany(TransportRoute, { foreignKey: 'origin_city_id', as: 'OriginRoutes', onDelete: 'CASCADE' });
City.hasMany(TransportRoute, { foreignKey: 'destination_city_id', as: 'DestinationRoutes', onDelete: 'CASCADE' });
TransportRoute.belongsTo(City, { foreignKey: 'origin_city_id', as: 'OriginCity' });
TransportRoute.belongsTo(City, { foreignKey: 'destination_city_id', as: 'DestinationCity' });

TransportOperator.hasMany(TransportService, { foreignKey: 'operator_id', onDelete: 'CASCADE' });
TransportService.belongsTo(TransportOperator, { foreignKey: 'operator_id', as: 'Operator' });

TransportRoute.hasMany(TransportService, { foreignKey: 'route_id', onDelete: 'CASCADE' });
TransportService.belongsTo(TransportRoute, { foreignKey: 'route_id', as: 'Route' });

TransportService.hasMany(TransportStop, { foreignKey: 'service_id', as: 'Stops', onDelete: 'CASCADE' });
TransportStop.belongsTo(TransportService, { foreignKey: 'service_id', as: 'Service' });

TransportService.hasMany(TransportFare, { foreignKey: 'service_id', as: 'Fares', onDelete: 'CASCADE' });
TransportFare.belongsTo(TransportService, { foreignKey: 'service_id', as: 'Service' });

User.hasMany(TransportBooking, { foreignKey: 'user_id', onDelete: 'CASCADE' });
TransportBooking.belongsTo(User, { foreignKey: 'user_id' });
TransportService.hasMany(TransportBooking, { foreignKey: 'service_id', as: 'Bookings', onDelete: 'RESTRICT' });
TransportBooking.belongsTo(TransportService, { foreignKey: 'service_id', as: 'Service' });

// Grounded Travel Data System Relationships
TravelRouteReference.hasMany(TravelRouteLeg, { foreignKey: 'travel_route_id', as: 'Legs', onDelete: 'CASCADE' });
TravelRouteLeg.belongsTo(TravelRouteReference, { foreignKey: 'travel_route_id', as: 'Route' });

TravelRouteLeg.hasMany(TravelTransportOption, { foreignKey: 'route_leg_id', as: 'Options', onDelete: 'CASCADE' });
TravelTransportOption.belongsTo(TravelRouteLeg, { foreignKey: 'route_leg_id', as: 'Leg' });

TravelRouteReference.hasMany(TravelTransportOption, { foreignKey: 'travel_route_id', as: 'AllOptions', onDelete: 'CASCADE' });
TravelTransportOption.belongsTo(TravelRouteReference, { foreignKey: 'travel_route_id', as: 'Route' });

TravelDataSource.hasMany(TravelTransportOption, { foreignKey: 'source_id', as: 'Options', onDelete: 'SET NULL' });
TravelTransportOption.belongsTo(TravelDataSource, { foreignKey: 'source_id', as: 'Source' });

DatasetImportLog.hasMany(DataValidationIssue, { foreignKey: 'import_log_id', as: 'Issues', onDelete: 'CASCADE' });
DataValidationIssue.belongsTo(DatasetImportLog, { foreignKey: 'import_log_id', as: 'ImportLog' });

// Normalized Travel & Hospitality Relationships
Hotel.hasMany(HotelAmenity, { foreignKey: 'hotel_id', as: 'Amenities', onDelete: 'CASCADE' });
HotelAmenity.belongsTo(Hotel, { foreignKey: 'hotel_id', as: 'Hotel' });

Hotel.hasMany(HotelRoomType, { foreignKey: 'hotel_id', as: 'RoomTypes', onDelete: 'CASCADE' });
HotelRoomType.belongsTo(Hotel, { foreignKey: 'hotel_id', as: 'Hotel' });

City.hasMany(Hotel, { foreignKey: 'city_id', as: 'Hotels', onDelete: 'SET NULL' });
Hotel.belongsTo(City, { foreignKey: 'city_id', as: 'City' });

Destination.hasMany(Hotel, { foreignKey: 'destination_id', as: 'Hotels', onDelete: 'SET NULL' });
Hotel.belongsTo(Destination, { foreignKey: 'destination_id', as: 'Destination' });

Destination.hasMany(DestinationActivity, { foreignKey: 'destination_id', as: 'Activities', onDelete: 'CASCADE' });
DestinationActivity.belongsTo(Destination, { foreignKey: 'destination_id', as: 'Destination' });

Destination.hasMany(DestinationSeason, { foreignKey: 'destination_id', as: 'Seasons', onDelete: 'CASCADE' });
DestinationSeason.belongsTo(Destination, { foreignKey: 'destination_id', as: 'Destination' });

Destination.hasMany(DestinationImage, { foreignKey: 'destination_id', as: 'Images', onDelete: 'CASCADE' });
DestinationImage.belongsTo(Destination, { foreignKey: 'destination_id', as: 'Destination' });

module.exports = {
  sequelize,
  User,
  Trip,
  Route,
  Booking,
  Transport,
  Analytics,
  Station,
  Session,
  OtpVerification,
  LoginHistory,
  CarbonEmission,
  FoodRecommendation,
  AdminLog,
  SecurityAlert,
  RefreshToken,
  ChatbotKnowledge,
  ChatHistory,
  Train,
  TrainSchedule,
  TrainFare,
  Coupon,
  SearchAnalytics,
  FavoriteRoute,
  UserLoyalty,
  UserSecurity,
  UserPasskey,
  Announcement,
  Transaction,
  PaymentLog,
  SupportTicket,
  SupportMessage,
  SupportAttachment,
  LiveTrainStatus,
  SosAlert,
  AiPrediction,
  FareForecast,
  DelayPrediction,
  OccupancyPrediction,
  CrowdPrediction,
  RecommendationLog,
  ModelMetric,
  KnowledgeDocument,
  DocumentChunk,
  Embedding,
  AiQuery,
  VoiceLog,
  StationModel,
  UserActivityLog,
  Destination,
  Report,
  AdminNotification,
  HotelReservation,
  ProcessedWebhookEvent,
  IdempotencyKey,
  BookingEvent,
  Organization,
  ApiKey,
  ApiUsageLog,
  Wallet,
  WalletTransaction,
  Story,
  NewsletterSubscriber,
  City,
  TransportOperator,
  TransportRoute,
  TransportService,
  TransportStop,
  TransportFare,
  TransportBooking,
  TravelDataSource,
  TravelRouteReference,
  TravelRouteLeg,
  TravelTransportOption,
  DatasetImportLog,
  DataValidationIssue,
  State,
  Hotel,
  HotelAmenity,
  HotelRoomType,
  DestinationActivity,
  DestinationSeason,
  DestinationImage
};

