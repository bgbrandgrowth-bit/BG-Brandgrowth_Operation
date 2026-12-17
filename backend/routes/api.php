<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DevAiController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\Admin\RoleController;
use App\Http\Controllers\Api\Admin\PermissionController;
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\Admin\DepartmentController;
use App\Http\Controllers\Api\Admin\PositionController;
use App\Http\Controllers\Api\Admin\ServiceController;
use App\Http\Controllers\Api\Admin\ServicePackageController;
use App\Http\Controllers\Api\Admin\QuotationController;
use App\Http\Controllers\Api\Admin\NotificationController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\ContractController;
use App\Http\Controllers\Api\Crm\LeadController;
use App\Http\Controllers\Api\Crm\CrmContractController;
use App\Http\Controllers\Api\Crm\InvoiceController;
use App\Http\Controllers\Api\Crm\CommissionController;
use App\Http\Controllers\Api\Crm\CrmClientController;
use App\Http\Controllers\Api\People\AttendanceController as PeopleAttendanceController;
use App\Http\Controllers\Api\People\LeaveRequestController as PeopleLeaveRequestController;
use App\Http\Controllers\Api\People\HolidayController as PeopleHolidayController;
use App\Http\Controllers\Api\People\AttendanceReportController as PeopleAttendanceReportController;
use App\Http\Controllers\Api\People\AttendanceRegisterController;
use App\Http\Controllers\Api\Work\MyDayController;
use App\Http\Controllers\Api\Work\TaskController as WorkTaskController;
use App\Http\Controllers\Api\Work\TaskTemplateController;
use App\Http\Controllers\Api\Work\ScheduledEventController;
use App\Http\Controllers\Api\Work\ProjectController;
use App\Http\Controllers\Api\Work\ProductionController;
use App\Http\Controllers\Api\Work\ContractPeriodController;
use App\Http\Controllers\Api\Work\DeliverableTemplateController;
use App\Http\Controllers\Api\Work\ProdTaskGroupController;
use App\Http\Controllers\Api\Work\ProdGroupTaskController;
use App\Http\Controllers\Api\Work\ApprovalController;
use App\Http\Controllers\Api\Work\ContractCreditController;
use App\Http\Controllers\Api\Work\DeliverableController;
use App\Http\Controllers\Api\Admin\CreditCatalogueController;
use App\Http\Controllers\Api\Reports\TaskReportController;
use App\Http\Controllers\Api\Reports\WeeklyStaffReportController;
use App\Http\Controllers\Api\Reports\WeeklyTeamReportController;
use App\Http\Controllers\Api\Reports\MonthlyStaffReportController;
use App\Http\Controllers\Api\Reports\MonthlyOpsReportController;
use App\Http\Controllers\Api\Reports\DirectorReportController;
use App\Http\Controllers\Api\Reports\ContractUtilizationReportController;
use App\Http\Controllers\Api\Reports\MissingDataAlertController;
use App\Http\Controllers\Api\Reports\MonthlyClientReportController;
use App\Http\Controllers\Api\Training\KnowledgeShareController;
use App\Http\Controllers\Api\Training\TrainingConsultingSessionController;
use App\Http\Controllers\Api\Training\TrainingEnrollmentController;
use App\Http\Controllers\Api\Training\TrainingLessonController;
use App\Http\Controllers\Api\Training\TrainingProgramController;
use App\Http\Controllers\Api\Studio\StudioAssetController;
use App\Http\Controllers\Api\Studio\StudioCalendarController;
use App\Http\Controllers\Api\Studio\StudioPerformanceController;
use App\Http\Controllers\Api\Studio\StudioPublishingController;
use App\Http\Controllers\Api\Studio\StudioProductionController;
use App\Http\Controllers\Api\Admin\KnowledgeShareSettingController;
use App\Http\Controllers\Api\Admin\ReminderController;
use App\Http\Controllers\Api\Admin\ServiceRequestFieldController;
use App\Http\Controllers\Api\Admin\ServiceCategoryController;
use App\Http\Controllers\Api\ClientPortalController;
use App\Http\Controllers\Api\TelegramWebhookController;
use App\Http\Controllers\Api\RecycleBinController;
use App\Http\Controllers\Api\ActivityLogController;
use App\Http\Controllers\Api\Work\TaskCommentController;
use App\Http\Controllers\Api\Work\TimeLogController;
use App\Http\Controllers\Api\Work\TaskAttachmentController;
use App\Http\Controllers\Api\Work\MilestoneController;
use App\Http\Controllers\Api\Work\OpsStrategyController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Route;

// ── Public routes ──────────────────────────────────────────────────────────
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// Client Portal public endpoints (no Sanctum auth required)
Route::prefix('client-portal')->group(function () {
    Route::post('/auth',  [ClientPortalController::class, 'auth']);   // magic-link login
    Route::get('/info',   [ClientPortalController::class, 'info']);   // preview client name before login
});

// Service categories – public (no auth) – used by client portal + request form
Route::get('/service-categories', [ServiceCategoryController::class, 'publicList']);

// Actor call sheet — public read-only access via production token
Route::get('/studio/callsheet/{token}', [StudioProductionController::class, 'callsheet']);

// Telegram bot webhook (called by Telegram servers — no auth)
Route::post('/telegram/webhook', [TelegramWebhookController::class, 'handle']);

// Monthly Digital Client Report HTML view (public iframe embedded via Next.js same-origin rewrite)
Route::get('/reports/monthly-client/html', [MonthlyClientReportController::class, 'html']);
Route::get('/reports/monthly-client/data', [MonthlyClientReportController::class, 'show']);
Route::post('/reports/monthly-client/save-insights', [MonthlyClientReportController::class, 'saveInsights']);

// Protected routes
Route::middleware('auth:sanctum')->group(function () {
    // Auth routes
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/refresh', [AuthController::class, 'refresh']);

    // Departments lookup for all authenticated staff (used in reports & filters)
    Route::get('/departments', [DepartmentController::class, 'index']);

    // Broadcasting channel authentication endpoint
    Broadcast::routes(['middleware' => ['auth:sanctum']]);

    // Client portal authenticated routes (token scope: client-portal)
    Route::prefix('client-portal')->group(function () {
        Route::get('/me',                          [ClientPortalController::class, 'me']);
        Route::get('/reserved-dates',              [ClientPortalController::class, 'reservedDates']);
        Route::post('/request',                    [ClientPortalController::class, 'submitRequest']);
        Route::put('/request/{requestId}',         [ClientPortalController::class, 'updateRequest']);
        Route::delete('/request/{requestId}',      [ClientPortalController::class, 'deleteRequest']);
        Route::get('/my-requests',                 [ClientPortalController::class, 'myRequests']);
        Route::get('/my-wallet',                   [ClientPortalController::class, 'myWallet']);
        Route::post('/topup-request',              [ClientPortalController::class, 'requestTopup']);
        Route::post('/tasks/{taskId}/respond',     [ClientPortalController::class, 'respondToTask']);
        Route::get('/invoices',                    [ClientPortalController::class, 'myInvoices']);
        Route::get('/invoices/{invoiceId}',        [ClientPortalController::class, 'invoiceDetail']);
        Route::post('/invoices/{invoiceId}/mark-paid', [ClientPortalController::class, 'markInvoicePaid']);
        Route::get('/contracts',                   [ClientPortalController::class, 'myContracts']);
        Route::get('/contracts/{contractId}/deliveries', [ClientPortalController::class, 'contractDeliveries']);
        Route::get('/reports',                     [ClientPortalController::class, 'myReports']);
        Route::get('/users',                       [ClientPortalController::class, 'portalUsers']);
        Route::post('/users',                      [ClientPortalController::class, 'addPortalUser']);
        Route::delete('/users/{userId}',           [ClientPortalController::class, 'removePortalUser']);
        Route::get('/catalog',                     [ClientPortalController::class, 'catalog']);
        Route::post('/purchase',                   [ClientPortalController::class, 'purchase']);
        Route::get('/request-fields',              [ClientPortalController::class, 'requestFields']);
        Route::get('/categories',                  [ClientPortalController::class, 'categories']);
        Route::get('/productions',                              [ClientPortalController::class, 'listProductionsForClient']);
        Route::get('/productions/{deliverableId}',             [ClientPortalController::class, 'getProductionForClient']);
        Route::post('/deliverables/{deliverableId}/notes',     [ClientPortalController::class, 'uploadClientNote']);
        Route::put('/deliverables/{deliverableId}/notes/{noteId}', [ClientPortalController::class, 'updateClientNote']);
    });

    // Profile routes
    Route::post('/profile/update', [ProfileController::class, 'updateProfile']);
    Route::post('/profile/change-password', [ProfileController::class, 'changePassword']);

    // Admin routes
    // Gate: any role with at least one admin-area permission can enter /admin.
    // Individual sensitive routes still carry their own permission middleware.
    // Include role/permission management slugs so custom admin roles can use
    // /admin/roles without also requiring users.view.
    Route::prefix('admin')->middleware('permission:users.view,users.roles,admin.roles.view,admin.roles.create,admin.roles.update,admin.roles.assign-permissions,admin.roles.duplicate,admin.permissions.create,admin.permissions.update,admin.permissions.delete,admin.permissions.sync,admin.contracts.view,admin.services.view,admin.templates.view,admin.notifications.view,admin.reminders.view,admin.knowledge.view,admin.audit.view')->group(function () {
        // Dashboard
        Route::get('/dashboard', [DashboardController::class, 'index']);

        // User management — permission-based access (each operation can be controlled independently)
        Route::get('/users/stats', [UserController::class, 'stats'])->middleware('permission:users.view');
        Route::get('/users/birthdays/today', [UserController::class, 'birthdaysToday'])->middleware('permission:users.view');
        Route::post('/users/bulk-action', [UserController::class, 'bulkAction'])->middleware('permission:users.edit');
        Route::get('/users/export-csv', [UserController::class, 'exportCsv'])->middleware('permission:users.view');
        Route::post('/users/{id}/roles', [UserController::class, 'assignRoles'])->middleware('permission:users.roles');
        Route::get('/users',                    [UserController::class, 'index'])->middleware('permission:users.view');
        Route::post('/users',                   [UserController::class, 'store'])->middleware('permission:users.create');
        Route::get('/users/{id}',               [UserController::class, 'show'])->middleware('permission:users.view');
        Route::put('/users/{id}',               [UserController::class, 'update'])->middleware('permission:users.edit');
        Route::patch('/users/{id}',             [UserController::class, 'update'])->middleware('permission:users.edit');
        Route::delete('/users/{id}',            [UserController::class, 'destroy'])->middleware('permission:users.delete');
        
        // Department management
        Route::get('/departments/org-chart', [DepartmentController::class, 'orgChart']);
        Route::apiResource('departments', DepartmentController::class);

        // Position management
        Route::apiResource('positions', PositionController::class);

        // Service catalog management
        Route::apiResource('services', ServiceController::class);
        Route::apiResource('service-packages', ServicePackageController::class);
        Route::get('/quotations/analytics', [QuotationController::class, 'analytics']);
        Route::apiResource('quotations', QuotationController::class);

        // Service categories management (admin)
        Route::post('/service-categories/reorder',               [ServiceCategoryController::class, 'reorder']);
        Route::get('/service-categories',                         [ServiceCategoryController::class, 'index']);
        Route::post('/service-categories',                        [ServiceCategoryController::class, 'store']);
        Route::get('/service-categories/{serviceCategory}',       [ServiceCategoryController::class, 'show']);
        Route::put('/service-categories/{serviceCategory}',       [ServiceCategoryController::class, 'update']);
        Route::delete('/service-categories/{serviceCategory}',    [ServiceCategoryController::class, 'destroy']);

        // Service request field configurator (for client portal request form)
        Route::post('/service-request-fields/reorder', [ServiceRequestFieldController::class, 'reorder']);
        Route::post('/service-request-fields/seed',    [ServiceRequestFieldController::class, 'seedDefaults']);
        Route::get('/service-request-fields/export',   [ServiceRequestFieldController::class, 'export']);
        Route::post('/service-request-fields/import',  [ServiceRequestFieldController::class, 'import']);
        Route::get('/service-request-fields',          [ServiceRequestFieldController::class, 'index']);
        Route::post('/service-request-fields',         [ServiceRequestFieldController::class, 'store']);
        Route::put('/service-request-fields/{id}',     [ServiceRequestFieldController::class, 'update']);
        Route::delete('/service-request-fields/{id}',  [ServiceRequestFieldController::class, 'destroy']);
        
        // Role management — permission-based access (each operation can be controlled independently)
        Route::get('/roles',                    [RoleController::class, 'index'])->middleware('permission:admin.roles.view');
        Route::post('/roles',                   [RoleController::class, 'store'])->middleware('permission:admin.roles.create');
        Route::get('/roles/{id}',               [RoleController::class, 'show'])->middleware('permission:admin.roles.view');
        Route::put('/roles/{id}',               [RoleController::class, 'update'])->middleware('permission:admin.roles.update');
        Route::patch('/roles/{id}',             [RoleController::class, 'update'])->middleware('permission:admin.roles.update');
        Route::delete('/roles/{id}',            [RoleController::class, 'destroy'])->middleware('permission:admin.roles.delete');
        Route::post('/roles/{id}/permissions',  [RoleController::class, 'assignPermissions'])->middleware('permission:admin.roles.assign-permissions');
        Route::post('/roles/{id}/duplicate',    [RoleController::class, 'duplicate'])->middleware('permission:admin.roles.duplicate');
        
        // Permission management — read-only: any admin/manager can list permissions (needed for Roles page)
        Route::get('/permissions/all',     [PermissionController::class, 'all']);
        Route::get('/permissions/modules', [PermissionController::class, 'modules']);
        Route::get('/permissions',         [PermissionController::class, 'index']);
        Route::get('/permissions/{permission}', [PermissionController::class, 'show']);

        // Permission write operations — permission-based (can be enabled per role dynamically)
        // Uses individual permission middleware for granular control
        Route::post('/permissions/sync', [PermissionController::class, 'sync'])->middleware('permission:admin.permissions.sync');
        Route::post('/permissions',              [PermissionController::class, 'store'])->middleware('permission:admin.permissions.create');
        Route::put('/permissions/{permission}',  [PermissionController::class, 'update'])->middleware('permission:admin.permissions.update');
        Route::patch('/permissions/{permission}',[PermissionController::class, 'update'])->middleware('permission:admin.permissions.update');
        Route::delete('/permissions/{permission}',[PermissionController::class, 'destroy'])->middleware('permission:admin.permissions.delete');
        
        // Contract routes
        Route::get('/contracts', [ContractController::class, 'overview']);
        Route::get('/users/{user}/contracts', [ContractController::class, 'index']);
        Route::post('/users/{user}/contracts', [ContractController::class, 'store']);
        Route::put('/users/{user}/contracts/{contract}', [ContractController::class, 'update']);
        Route::delete('/users/{user}/contracts/{contract}', [ContractController::class, 'destroy']);
        Route::post('/users/{user}/contracts/{contract}/upload', [ContractController::class, 'upload']);

        // Notification settings
        Route::get('/notifications/settings', [NotificationController::class, 'getSettings']);
        Route::put('/notifications/settings', [NotificationController::class, 'updateSettings']);
        Route::post('/notifications/test-telegram', [NotificationController::class, 'testTelegram']);
        Route::post('/notifications/test-template', [NotificationController::class, 'testTemplate']);
        Route::post('/notifications/send-team-message', [NotificationController::class, 'sendTeamMessage']);
        Route::post('/notifications/send-internal-alert', [NotificationController::class, 'sendInternalAlert']);
        // Client Telegram groups
        Route::get('/notifications/client-groups', [NotificationController::class, 'getClientGroups']);
        Route::put('/notifications/client-groups/{clientId}', [NotificationController::class, 'updateClientGroup']);
        Route::post('/notifications/client-groups/{clientId}/test', [NotificationController::class, 'testClientGroup']);

        // Knowledge Share KPI settings (admin)
        Route::get('/knowledge-settings', [KnowledgeShareSettingController::class, 'index']);
        Route::get('/knowledge-settings/global-default', [KnowledgeShareSettingController::class, 'globalDefault']);
        Route::put('/knowledge-settings/global-default', [KnowledgeShareSettingController::class, 'updateGlobalDefault']);
        Route::put('/knowledge-settings/users/{userId}', [KnowledgeShareSettingController::class, 'upsertUser']);
        Route::delete('/knowledge-settings/users/{userId}', [KnowledgeShareSettingController::class, 'resetUser']);
        Route::post('/knowledge-settings/bulk', [KnowledgeShareSettingController::class, 'bulkUpdate']);

        // Knowledge Share KPI overview (admin)
        Route::get('/knowledge-shares/kpi-overview', [KnowledgeShareController::class, 'kpiOverview']);

        // Task Templates (admin CRUD)
        Route::get('/task-templates', [TaskTemplateController::class, 'adminIndex']);
        Route::post('/task-templates', [TaskTemplateController::class, 'store']);
        Route::put('/task-templates/{id}', [TaskTemplateController::class, 'update']);
        Route::delete('/task-templates/{id}', [TaskTemplateController::class, 'destroy']);

        // Scheduled Events (admin CRUD)
        Route::get('/scheduled-events', [ScheduledEventController::class, 'adminIndex']);
        Route::post('/scheduled-events', [ScheduledEventController::class, 'store']);
        Route::get('/scheduled-events/{id}/rsvps', [ScheduledEventController::class, 'adminRsvps']);
        Route::put('/scheduled-events/{id}', [ScheduledEventController::class, 'update']);
        Route::delete('/scheduled-events/{id}', [ScheduledEventController::class, 'destroy']);

        // Reminders (admin full CRUD)
        Route::get('/reminders', [ReminderController::class, 'index']);
        Route::post('/reminders', [ReminderController::class, 'store']);
        Route::get('/reminders/{id}', [ReminderController::class, 'show']);
        Route::put('/reminders/{id}', [ReminderController::class, 'update']);
        Route::post('/reminders/{id}/publish', [ReminderController::class, 'publish']);
        Route::delete('/reminders/{id}', [ReminderController::class, 'destroy']);

        // ── Credit Catalogue (admin) ──────────────────────────────────────
        Route::get('/credit-catalogue',          [CreditCatalogueController::class, 'index']);
        Route::post('/credit-catalogue',         [CreditCatalogueController::class, 'store']);
        Route::patch('/credit-catalogue/{id}',   [CreditCatalogueController::class, 'update']);
        Route::delete('/credit-catalogue/{id}',  [CreditCatalogueController::class, 'destroy']);
        // Top-up approval
        Route::post('/topup/{id}/approve',       [ContractCreditController::class, 'approveTopup']);
        Route::post('/topup/{id}/reject',        [ContractCreditController::class, 'rejectTopup']);
    });

    // People routes
    Route::prefix('people')->group(function () {
        Route::get('/attendance/today', [PeopleAttendanceController::class, 'today']);
        Route::get('/attendance/my-schedule', [PeopleAttendanceController::class, 'mySchedule']);
        Route::get('/attendance/my-monthly-stats', [PeopleAttendanceController::class, 'myMonthlyStats']);
        Route::get('/attendance/records', [PeopleAttendanceReportController::class, 'getRecords']);        Route::post('/attendance/check-in', [PeopleAttendanceController::class, 'checkIn']);
        Route::post('/attendance/check-out', [PeopleAttendanceController::class, 'checkOut']);

        Route::get('/leave-requests', [PeopleLeaveRequestController::class, 'index']);
        Route::post('/leave-requests', [PeopleLeaveRequestController::class, 'store']);
        Route::put('/leave-requests/{id}', [PeopleLeaveRequestController::class, 'update']);

        Route::get('/holidays', [PeopleHolidayController::class, 'index']);
        Route::get('/holidays/upcoming', [PeopleHolidayController::class, 'upcoming']);
        Route::post('/holidays', [PeopleHolidayController::class, 'store']);
        Route::put('/holidays/{id}', [PeopleHolidayController::class, 'update']);
        Route::delete('/holidays/{id}', [PeopleHolidayController::class, 'destroy']);

        // Reports routes
        Route::get('/reports/dashboard', [PeopleAttendanceReportController::class, 'dashboard']);
        Route::get('/reports/employee', [PeopleAttendanceReportController::class, 'employeeReport']);
        Route::get('/reports/department', [PeopleAttendanceReportController::class, 'departmentReport']);
        Route::get('/reports/trends', [PeopleAttendanceReportController::class, 'trends']);
        Route::get('/reports/attendance-rates', [PeopleAttendanceReportController::class, 'attendanceRates']);
        Route::get('/reports/export-csv', [PeopleAttendanceReportController::class, 'exportCsv']);

        // ── Attendance Register (employee × date matrix) ──────────────────
        Route::get('/reports/register', [AttendanceRegisterController::class, 'register']);
        Route::get('/reports/register/export-csv', [AttendanceRegisterController::class, 'exportCsv']);
    });

    // Work routes
    Route::prefix('work')->group(function () {
        // My Day
        Route::get('/myday', [MyDayController::class, 'index']);
        Route::get('/myday/tasks', [MyDayController::class, 'getTasks']);
        Route::get('/myday/events', [MyDayController::class, 'getEvents']);
        Route::post('/myday/tasks', [MyDayController::class, 'createTask']);
        Route::post('/myday/events', [MyDayController::class, 'createEvent']);
        Route::put('/myday/events/{id}', [MyDayController::class, 'updateEvent']);
        Route::delete('/myday/events/{id}', [MyDayController::class, 'deleteEvent']);
        Route::put('/myday/tasks/{id}', [MyDayController::class, 'updateTask']);
        Route::delete('/myday/tasks/{id}', [MyDayController::class, 'deleteTask']);
        Route::patch('/myday/tasks/{id}/toggle', [MyDayController::class, 'toggleTask']);

        // Event RSVP
        Route::get('/events/pending-rsvps', [ScheduledEventController::class, 'pendingRsvps']);
        Route::post('/events/{id}/rsvp', [ScheduledEventController::class, 'rsvp']);

        Route::get('/tasks',                          [WorkTaskController::class, 'index']);
        Route::post('/tasks',                         [WorkTaskController::class, 'store']);
        Route::put('/tasks/{id}',                     [WorkTaskController::class, 'update']);
        Route::delete('/tasks/{id}',                  [WorkTaskController::class, 'destroy']);
        Route::get('/tasks/{id}/subtasks',            [WorkTaskController::class, 'subtasks']);
        Route::post('/tasks/{id}/subtasks',           [WorkTaskController::class, 'addSubtask']);
        Route::patch('/tasks/{id}/subtasks/{subId}',  [WorkTaskController::class, 'updateSubtask']);

        // Projects – full CRUD + task management
        Route::get('/projects/crm-contracts', [ProjectController::class, 'crmContracts']);
        Route::get('/projects', [ProjectController::class, 'index']);
        Route::post('/projects', [ProjectController::class, 'store']);
        Route::get('/projects/{id}', [ProjectController::class, 'show']);
        Route::put('/projects/{id}', [ProjectController::class, 'update']);
        Route::delete('/projects/{id}', [ProjectController::class, 'destroy']);
        Route::post('/projects/{id}/restore', [ProjectController::class, 'restore']);
        Route::get('/projects/{id}/tasks', [ProjectController::class, 'tasks']);
        Route::post('/projects/{id}/tasks', [ProjectController::class, 'addTask']);
        Route::patch('/projects/{projectId}/tasks/{taskId}', [ProjectController::class, 'updateTask']);

        // ── Production Management System ──────────────────────────────────
        Route::get('/production/stats',                          [ProductionController::class, 'stats']);
        Route::get('/production/bundles',                        [ProductionController::class, 'bundles']);
        Route::get('/production/bundles/{id}',                   [ProductionController::class, 'bundleShow']);
        Route::get('/production/users',                          [ProductionController::class, 'users']);

        // Deliverables
        Route::post('/production/bundles/{id}/deliverables',     [ProductionController::class, 'storeDeliverable']);
        Route::put('/production/deliverables/{id}',              [ProductionController::class, 'updateDeliverable']);
        Route::delete('/production/deliverables/{id}',           [ProductionController::class, 'destroyDeliverable']);

        // Contract Periods & Quota
        Route::get('/production/contracts/{contractId}/periods',          [ContractPeriodController::class, 'index']);
        Route::post('/production/contracts/{contractId}/periods/generate',[ContractPeriodController::class, 'generate']);
        Route::get('/production/contracts/{contractId}/quota-check',      [ContractPeriodController::class, 'quotaCheck']);
        Route::patch('/production/deliverables/{deliverableId}/carry-over',[ContractPeriodController::class, 'carryOver']);

        // ── Credit System (work routes) ───────────────────────────────────
        // Credit catalogue (read-only for all staff — needed for Convert dialog auto-match)
        Route::get('/credit-catalogue',                [CreditCatalogueController::class, 'index']);
        // Contract wallet & credits
        Route::get('/contracts/{id}/wallet',           [ContractCreditController::class, 'wallet']);
        Route::post('/contracts/{id}/credit-check',    [ContractCreditController::class, 'creditCheck']);
        Route::post('/contracts/{id}/topup',           [ContractCreditController::class, 'requestTopup']);
        Route::post('/contracts/{id}/auto-deduct',     [ContractCreditController::class, 'triggerAutoDeduct']);
        Route::post('/deliverables/{id}/override',     [ContractCreditController::class, 'overrideCredit']);
        // Deliverables (credit-aware CRUD)
        Route::get('/deliverables',                    [DeliverableController::class, 'index']);
        Route::post('/deliverables',                   [DeliverableController::class, 'store']);
        Route::patch('/deliverables/{id}',             [DeliverableController::class, 'update']);
        Route::delete('/deliverables/{id}',            [DeliverableController::class, 'destroy']);

        // Tasks
        Route::get('/production/my-deliverables',                [ProductionController::class, 'myDeliverables']);
        Route::get('/production/tasks',                          [ProductionController::class, 'tasks']);
        Route::post('/production/deliverables/{id}/tasks',       [ProductionController::class, 'storeTask']);
        Route::put('/production/tasks/{id}',                     [ProductionController::class, 'updateTask']);
        Route::delete('/production/tasks/{id}',                  [ProductionController::class, 'destroyTask']);
        Route::post('/production/tasks/{id}/accept',             [ProductionController::class, 'accept']);
        Route::post('/production/tasks/{id}/reject',             [ProductionController::class, 'reject']);

        // Subtasks
        Route::post('/production/tasks/{id}/subtasks',           [ProductionController::class, 'storeSubtask']);
        Route::patch('/production/subtasks/{id}',                [ProductionController::class, 'updateSubtask']);
        Route::delete('/production/subtasks/{id}',               [ProductionController::class, 'destroySubtask']);

        // Request Inbox
        Route::get('/production/inbox',                          [ProductionController::class, 'inbox']);
        Route::post('/production/inbox',                         [ProductionController::class, 'storeInbox']);
        Route::patch('/production/inbox/{id}/approve',           [ProductionController::class, 'approveInbox']);
        Route::patch('/production/inbox/{id}/reject',            [ProductionController::class, 'rejectInbox']);
        Route::post('/production/inbox/{id}/convert',            [ProductionController::class, 'convertInbox']);
        Route::delete('/production/inbox/{id}',                  [ProductionController::class, 'destroyInbox']);

        // ── Deliverable Templates ─────────────────────────────────────────
        Route::get('/deliverable-templates',                         [DeliverableTemplateController::class, 'index']);
        Route::get('/deliverable-templates/trashed',                 [DeliverableTemplateController::class, 'trashed']);
        Route::post('/deliverable-templates',                        [DeliverableTemplateController::class, 'store']);
        Route::get('/deliverable-templates/{id}',                    [DeliverableTemplateController::class, 'show']);
        Route::put('/deliverable-templates/{id}',                    [DeliverableTemplateController::class, 'update']);
        Route::delete('/deliverable-templates/{id}',                 [DeliverableTemplateController::class, 'destroy']);
        Route::post('/deliverable-templates/{id}/restore',           [DeliverableTemplateController::class, 'restore']);
        Route::post('/production/deliverables/{deliverableId}/apply-template/{templateId}',
                                                                     [DeliverableTemplateController::class, 'applyToDeliverable']);

        // ── Task Groups (phases per prod_deliverable) ─────────────────────
        Route::get('/production/deliverables/{id}/task-groups',      [ProdTaskGroupController::class, 'index']);
        Route::post('/production/deliverables/{id}/task-groups',     [ProdTaskGroupController::class, 'store']);
        Route::put('/production/task-groups/{id}',                   [ProdTaskGroupController::class, 'update']);
        Route::delete('/production/task-groups/{id}',                [ProdTaskGroupController::class, 'destroy']);
        Route::patch('/production/task-groups/reorder',              [ProdTaskGroupController::class, 'reorder']);

        // ── Prod Group Tasks (tasks within a task group) ──────────────────
        Route::get('/production/task-groups/{groupId}/tasks',        [ProdGroupTaskController::class, 'index']);
        Route::post('/production/task-groups/{groupId}/tasks',       [ProdGroupTaskController::class, 'store']);
        Route::patch('/production/prod-tasks/{id}',                  [ProdGroupTaskController::class, 'update']);
        Route::patch('/production/prod-tasks/{id}/status',           [ProdGroupTaskController::class, 'updateStatus']);
        Route::delete('/production/prod-tasks/{id}',                 [ProdGroupTaskController::class, 'destroy']);

        // Client portal invite generation (staff generates invite link for a CRM client)
        Route::post('/crm-clients/{clientId}/generate-invite',    [ClientPortalController::class, 'generateInvite']);
        Route::post('/crm-clients/{clientId}/reset-password',    [ClientPortalController::class, 'resetClientPassword']);

        // Telegram integration (staff)
        Route::post('/telegram/set-webhook',            [TelegramWebhookController::class, 'setWebhook']);
        Route::get('/telegram/mini-app-link/{clientId}',[TelegramWebhookController::class, 'miniAppLink']);

        // Active contracts list – for approval submission dropdowns
        Route::get('/active-contracts', [ApprovalController::class, 'activeContracts']);

        // Approvals – workflow: submit → approve | reject | revision → resubmit
        Route::get('/approvals', [ApprovalController::class, 'index']);
        Route::post('/approvals', [ApprovalController::class, 'store']);
        Route::get('/approvals/{id}', [ApprovalController::class, 'show']);
        Route::post('/approvals/{id}/approve', [ApprovalController::class, 'approve']);
        Route::post('/approvals/{id}/reject', [ApprovalController::class, 'reject']);
        Route::post('/approvals/{id}/revision', [ApprovalController::class, 'requestRevision']);
        Route::post('/approvals/{id}/resubmit', [ApprovalController::class, 'resubmit']);
        Route::delete('/approvals/{id}', [ApprovalController::class, 'destroy']);

        // Task Templates (user view + apply + personal CRUD)
        Route::get('/task-templates', [TaskTemplateController::class, 'userIndex']);
        Route::post('/task-templates', [TaskTemplateController::class, 'userStore']);
        Route::put('/task-templates/{id}', [TaskTemplateController::class, 'userUpdate']);
        Route::delete('/task-templates/{id}', [TaskTemplateController::class, 'userDestroy']);
        Route::post('/task-templates/{id}/apply', [TaskTemplateController::class, 'apply']);

        // ── Recycle Bin ──────────────────────────────────────────────────────
        Route::get('/recycle-bin',                       [RecycleBinController::class, 'index']);
        Route::post('/recycle-bin/{type}/{id}/restore',  [RecycleBinController::class, 'restore']);
        Route::delete('/recycle-bin/{type}/{id}',        [RecycleBinController::class, 'forceDelete']);

        // ── Audit / Activity Log ─────────────────────────────────────────────
        Route::get('/activity-logs',                     [ActivityLogController::class, 'index']);
        Route::get('/activity-logs/{type}/{id}',         [ActivityLogController::class, 'forModel']);

        // ── Task Comments ────────────────────────────────────────────────────
        Route::get('/production/tasks/{taskId}/comments',   [TaskCommentController::class, 'index']);
        Route::post('/production/tasks/{taskId}/comments',  [TaskCommentController::class, 'store']);
        Route::put('/production/comments/{id}',             [TaskCommentController::class, 'update']);
        Route::delete('/production/comments/{id}',          [TaskCommentController::class, 'destroy']);

        // ── Time Logs ────────────────────────────────────────────────────────
        Route::get('/production/tasks/{taskId}/time-logs',  [TimeLogController::class, 'index']);
        Route::post('/production/tasks/{taskId}/time-logs', [TimeLogController::class, 'store']);
        Route::put('/production/time-logs/{id}',            [TimeLogController::class, 'update']);
        Route::delete('/production/time-logs/{id}',         [TimeLogController::class, 'destroy']);

        // ── Attachments ──────────────────────────────────────────────────────
        Route::get('/production/deliverables/{deliverableId}/attachments',    [TaskAttachmentController::class, 'forDeliverable']);
        Route::post('/production/deliverables/{deliverableId}/attachments',   [TaskAttachmentController::class, 'uploadForDeliverable']);
        Route::get('/production/tasks/{taskId}/attachments',                  [TaskAttachmentController::class, 'forTask']);
        Route::post('/production/tasks/{taskId}/attachments',                 [TaskAttachmentController::class, 'uploadForTask']);
        Route::delete('/production/attachments/{id}',                         [TaskAttachmentController::class, 'destroy']);
        Route::get('/production/attachments/{id}/download',                   [TaskAttachmentController::class, 'download']);

        // ── Milestones ────────────────────────────────────────────────────────
        Route::get('/production/contracts/{contractId}/milestones',           [MilestoneController::class, 'index']);
        Route::post('/production/contracts/{contractId}/milestones',          [MilestoneController::class, 'store']);
        Route::patch('/production/contracts/{contractId}/milestones/reorder', [MilestoneController::class, 'reorder']);
        Route::put('/production/milestones/{id}',                             [MilestoneController::class, 'update']);
        Route::delete('/production/milestones/{id}',                          [MilestoneController::class, 'destroy']);

        // ── Team Members (non-admin user list for assignment dropdowns) ───────
        Route::get('/team-members', [WorkTaskController::class, 'teamMembers']);

        // ── Operations Planning & Strategy (permission-based control tower) ───
        Route::prefix('strategy')->middleware('permission:work.strategy.view,work.strategy.manage')->group(function () {
            Route::get('/dashboard', [OpsStrategyController::class, 'dashboard'])->middleware('permission:work.strategy.view,work.strategy.manage');
            Route::put('/inbox/{id}/decision', [OpsStrategyController::class, 'updateDecision'])->middleware('permission:work.strategy.manage');
            Route::post('/inbox/{id}/action', [OpsStrategyController::class, 'applyAction'])->middleware('permission:work.strategy.manage');
        });
    });

    // ── Dev/AI Hub ────────────────────────────────────────────────────────────
    Route::prefix('dev-ai')->group(function () {
        Route::post('/prompt', [DevAiController::class, 'prompt']);
    });

    Route::prefix('reports')->group(function () {
        Route::get('/daily-tasks/export', [TaskReportController::class, 'export']);
        Route::get('/daily-tasks', [TaskReportController::class, 'daily']);
        Route::get('/operations', [\App\Http\Controllers\Api\Work\OperationsReportController::class, 'dashboard']);

        // ── Missing Data Alerts ────────────────────────────────────────────
        Route::get('/missing-data-alerts', [MissingDataAlertController::class, 'index']);

        // ── Contract Utilization ───────────────────────────────────────────
        Route::get('/contract-utilization', [ContractUtilizationReportController::class, 'index']);
        Route::get('/contract-utilization/summary', [ContractUtilizationReportController::class, 'summary']);

        // ── Weekly Staff Reports ───────────────────────────────────────────
        Route::get('/weekly-staff', [WeeklyStaffReportController::class, 'index']);
        Route::post('/weekly-staff/generate', [WeeklyStaffReportController::class, 'generate']);
        Route::get('/weekly-staff/team-summary', [WeeklyStaffReportController::class, 'teamSummary']);
        Route::get('/weekly-staff/tasks', [WeeklyStaffReportController::class, 'staffTasks']);
        Route::get('/weekly-staff/deliverables', [WeeklyStaffReportController::class, 'staffDeliverables']);
        Route::get('/weekly-staff/{id}', [WeeklyStaffReportController::class, 'show']);
        Route::patch('/weekly-staff/{id}', [WeeklyStaffReportController::class, 'update']);
        Route::post('/weekly-staff/{id}/submit', [WeeklyStaffReportController::class, 'submit']);
        Route::post('/weekly-staff/{id}/approve', [WeeklyStaffReportController::class, 'approve']);
        Route::post('/weekly-staff/{id}/reject', [WeeklyStaffReportController::class, 'reject']);
        Route::get('/weekly-staff/{staffId}/export/pptx', [WeeklyStaffReportController::class, 'exportPptx']);
        Route::get('/weekly/staff/{staffId}/export/pptx', [WeeklyStaffReportController::class, 'exportPptx']);

        // ── Weekly Team Reports ────────────────────────────────────────────
        Route::get('/weekly-team', [WeeklyTeamReportController::class, 'index']);
        Route::post('/weekly-team/generate', [WeeklyTeamReportController::class, 'generate']);
        Route::get('/weekly-team/export/pptx', [WeeklyTeamReportController::class, 'exportPptx']);
        Route::post('/weekly-team/staff-reflections', [WeeklyTeamReportController::class, 'updateStaffReflections']);
        Route::get('/weekly-team/{id}', [WeeklyTeamReportController::class, 'show']);
        Route::patch('/weekly-team/{id}', [WeeklyTeamReportController::class, 'update']);
        Route::post('/weekly-team/{id}/submit', [WeeklyTeamReportController::class, 'submit']);
        Route::post('/weekly-team/{id}/approve', [WeeklyTeamReportController::class, 'approve']);

        // ── Monthly Staff Reports ──────────────────────────────────────────
        Route::get('/monthly-staff', [MonthlyStaffReportController::class, 'index']);
        Route::post('/monthly-staff/generate', [MonthlyStaffReportController::class, 'generate']);
        Route::get('/monthly-staff/tasks', [MonthlyStaffReportController::class, 'staffTasks']);
        Route::get('/monthly-staff/team-summary', [MonthlyStaffReportController::class, 'teamSummary']);
        Route::get('/monthly-staff/{id}', [MonthlyStaffReportController::class, 'show']);
        Route::patch('/monthly-staff/{id}', [MonthlyStaffReportController::class, 'update']);
        Route::post('/monthly-staff/{id}/submit', [MonthlyStaffReportController::class, 'submit']);
        Route::post('/monthly-staff/{id}/approve', [MonthlyStaffReportController::class, 'approve']);
        Route::post('/monthly-staff/{id}/reject', [MonthlyStaffReportController::class, 'reject']);

        // ── Monthly Ops Reports ────────────────────────────────────────────
        Route::get('/monthly-ops', [MonthlyOpsReportController::class, 'index']);
        Route::post('/monthly-ops/generate', [MonthlyOpsReportController::class, 'generate']);
        Route::get('/monthly-ops/deliverables', [MonthlyOpsReportController::class, 'deliverables']);
        Route::get('/monthly-ops/notes', [MonthlyOpsReportController::class, 'getNotes']);
        Route::post('/monthly-ops/notes', [MonthlyOpsReportController::class, 'saveNotes']);
        Route::get('/monthly-ops/{id}', [MonthlyOpsReportController::class, 'show']);
        Route::patch('/monthly-ops/{id}', [MonthlyOpsReportController::class, 'update']);
        Route::post('/monthly-ops/{id}/submit', [MonthlyOpsReportController::class, 'submit']);
        Route::post('/monthly-ops/{id}/approve', [MonthlyOpsReportController::class, 'approve']);
        Route::post('/monthly-ops/{id}/reject', [MonthlyOpsReportController::class, 'reject']);
        Route::post('/monthly-ops/{id}/actions', [MonthlyOpsReportController::class, 'storeAction']);
        Route::patch('/monthly-ops/{reportId}/actions/{actionId}', [MonthlyOpsReportController::class, 'updateAction']);

        // ── Director Reports ───────────────────────────────────────────────
        Route::get('/director', [DirectorReportController::class, 'index']);
        Route::post('/director/generate', [DirectorReportController::class, 'generate']);
        Route::get('/director/{id}', [DirectorReportController::class, 'show']);
        Route::patch('/director/{id}', [DirectorReportController::class, 'update']);
        Route::post('/director/{id}/approve', [DirectorReportController::class, 'approve']);

        // ── Monthly Digital Client Reports ─────────────────────────────────
        Route::get('/monthly-client', [MonthlyClientReportController::class, 'show']);
        Route::get('/monthly-client/clients', [MonthlyClientReportController::class, 'clients']);
    });

    // Studio routes
    Route::prefix('studio')->group(function () {
        Route::get('/lookups/clients', [StudioCalendarController::class, 'clients']);
        Route::get('/lookups/assignees', [StudioCalendarController::class, 'assignees']);
        Route::get('/lookups/deliverables', [StudioCalendarController::class, 'deliverables']);

        // Calendar
        Route::get('/calendar', [StudioCalendarController::class, 'index']);
        Route::get('/calendar/export-csv', [StudioCalendarController::class, 'exportCsv']);
        Route::patch('/calendar/bulk', [StudioCalendarController::class, 'bulk']);
        Route::post('/calendar/items', [StudioCalendarController::class, 'store']);
        Route::put('/calendar/items/{studioContentItem}', [StudioCalendarController::class, 'update']);
        Route::delete('/calendar/items/{studioContentItem}', [StudioCalendarController::class, 'destroy']);

        // Assets
        Route::get('/assets', [StudioAssetController::class, 'index']);
        Route::get('/assets/export-csv', [StudioAssetController::class, 'exportCsv']);
        Route::patch('/assets/bulk', [StudioAssetController::class, 'bulk']);
        Route::post('/assets/upload', [StudioAssetController::class, 'upload']);
        Route::put('/assets/{studioAsset}', [StudioAssetController::class, 'update']);
        Route::delete('/assets/{studioAsset}', [StudioAssetController::class, 'destroy']);
        Route::get('/assets/{studioAsset}/download', [StudioAssetController::class, 'download']);

        // Publishing
        Route::get('/publishing/logs', [StudioPublishingController::class, 'logs']);
        Route::get('/publishing/export-csv', [StudioPublishingController::class, 'exportCsv']);
        Route::patch('/publishing/bulk', [StudioPublishingController::class, 'bulk']);
        Route::post('/publishing/{studioContentItem}/publish', [StudioPublishingController::class, 'publish']);
        Route::post('/publishing/{studioContentItem}/retry', [StudioPublishingController::class, 'retry']);

        // Performance
        Route::get('/performance/overview', [StudioPerformanceController::class, 'overview']);
        Route::get('/performance/trends', [StudioPerformanceController::class, 'trends']);
        Route::get('/performance/top-content', [StudioPerformanceController::class, 'topContent']);
        Route::get('/performance/export-csv', [StudioPerformanceController::class, 'exportCsv']);

        // Productions — Video Production Script System
        Route::get('/ai/settings',                      [StudioProductionController::class, 'aiSettings']);
        Route::put('/ai/settings',                      [StudioProductionController::class, 'saveAiSettings']);
        Route::get('/script-knowledge',                 [StudioProductionController::class, 'scriptKnowledgeIndex']);
        Route::post('/script-knowledge',                [StudioProductionController::class, 'scriptKnowledgeStore']);
        Route::delete('/script-knowledge/{knowledge}',  [StudioProductionController::class, 'scriptKnowledgeDestroy']);
        Route::post('/script-knowledge/{knowledge}/import', [StudioProductionController::class, 'importFromKnowledge']);
        Route::get('/productions/lookups/deliverables', [StudioProductionController::class, 'lookupDeliverables']);
        Route::get('/productions/lookups/requests',     [StudioProductionController::class, 'lookupRequests']);
        Route::get('/productions',                      [StudioProductionController::class, 'index']);
        Route::post('/productions',                     [StudioProductionController::class, 'store']);
        Route::post('/productions/generate',            [StudioProductionController::class, 'generateScript']);
        Route::get('/productions/{videoProduction}',    [StudioProductionController::class, 'show']);
        Route::put('/productions/{videoProduction}',    [StudioProductionController::class, 'update']);
        Route::delete('/productions/{videoProduction}', [StudioProductionController::class, 'destroy']);

        // Scenes
        Route::post('/productions/{videoProduction}/scenes',                        [StudioProductionController::class, 'storeScene']);
        Route::put('/productions/{videoProduction}/scenes/{scene}',                 [StudioProductionController::class, 'updateScene']);
        Route::delete('/productions/{videoProduction}/scenes/{scene}',              [StudioProductionController::class, 'destroyScene']);

        // Shots (nested under scenes)
        Route::post('/productions/{videoProduction}/scenes/{scene}/shots',          [StudioProductionController::class, 'storeShot']);
        Route::put('/productions/{videoProduction}/scenes/{scene}/shots/{shot}',    [StudioProductionController::class, 'updateShot']);
        Route::delete('/productions/{videoProduction}/scenes/{scene}/shots/{shot}', [StudioProductionController::class, 'destroyShot']);

        // Cast
        Route::post('/productions/{videoProduction}/cast',       [StudioProductionController::class, 'storeCast']);
        Route::put('/productions/{videoProduction}/cast/{cast}', [StudioProductionController::class, 'updateCast']);
        Route::delete('/productions/{videoProduction}/cast/{cast}', [StudioProductionController::class, 'destroyCast']);

        // Props
        Route::post('/productions/{videoProduction}/props',       [StudioProductionController::class, 'storeProp']);
        Route::put('/productions/{videoProduction}/props/{prop}', [StudioProductionController::class, 'updateProp']);
        Route::delete('/productions/{videoProduction}/props/{prop}', [StudioProductionController::class, 'destroyProp']);

        // Locations
        Route::post('/productions/{videoProduction}/locations',            [StudioProductionController::class, 'storeLocation']);
        Route::put('/productions/{videoProduction}/locations/{location}',  [StudioProductionController::class, 'updateLocation']);
        Route::delete('/productions/{videoProduction}/locations/{location}', [StudioProductionController::class, 'destroyLocation']);

        // Checklist
        Route::post('/productions/{videoProduction}/checklist',                         [StudioProductionController::class, 'storeChecklist']);
        Route::patch('/productions/{videoProduction}/checklist/{checklistItem}/toggle', [StudioProductionController::class, 'toggleChecklist']);
        Route::put('/productions/{videoProduction}/checklist/{checklistItem}',          [StudioProductionController::class, 'updateChecklist']);
        Route::delete('/productions/{videoProduction}/checklist/{checklistItem}',       [StudioProductionController::class, 'destroyChecklist']);
    });

    // Reminders (all authenticated users — returns only published & active reminders scoped to the user)
    Route::get('/reminders', [ReminderController::class, 'index']);

    // CRM routes (all authenticated users)
    Route::prefix('crm')->group(function () {
        // CRM Clients (full CRUD)
        Route::get('/clients',        [CrmClientController::class, 'index']);
        Route::post('/clients',       [CrmClientController::class, 'store']);
        Route::get('/clients/{id}',   [CrmClientController::class, 'show']);
        Route::put('/clients/{id}',   [CrmClientController::class, 'update']);
        Route::delete('/clients/{id}',[CrmClientController::class, 'destroy']);

        // Leads (pipeline)
        Route::get('/leads',             [LeadController::class, 'index']);
        Route::post('/leads',            [LeadController::class, 'store']);
        Route::get('/leads/{lead}',      [LeadController::class, 'show']);
        Route::put('/leads/{lead}',      [LeadController::class, 'update']);
        Route::delete('/leads/{lead}',   [LeadController::class, 'destroy']);

        // CRM Contracts (client agreements, NOT HR employment contracts)
        Route::get('/contracts',                              [CrmContractController::class, 'index']);
        Route::post('/contracts',                             [CrmContractController::class, 'store']);
        Route::get('/contracts/{contract}',                   [CrmContractController::class, 'show']);
        Route::put('/contracts/{contract}',                   [CrmContractController::class, 'update']);
        Route::delete('/contracts/{contract}',                [CrmContractController::class, 'destroy']);
        Route::post('/contracts/{contract}/upload',           [CrmContractController::class, 'upload']);
        Route::post('/contracts/{contract}/generate-invoice', [CrmContractController::class, 'generateInvoice']);

        // Services lookup (active services for dropdowns in contracts/invoices)
        Route::get('/services',                      [InvoiceController::class, 'services']);

        // Packages lookup (active service packages for dropdowns in contracts/invoices)
        Route::get('/packages',                      [InvoiceController::class, 'packages']);

        // Invoices / Billing
        Route::get('/invoices',                      [InvoiceController::class, 'index']);
        Route::post('/invoices',                     [InvoiceController::class, 'store']);
        Route::get('/invoices/{invoice}',            [InvoiceController::class, 'show']);
        Route::put('/invoices/{invoice}',            [InvoiceController::class, 'update']);
        Route::delete('/invoices/{invoice}',         [InvoiceController::class, 'destroy']);
        Route::post('/invoices/{invoice}/send',      [InvoiceController::class, 'send']);
        Route::post('/invoices/{invoice}/mark-paid', [InvoiceController::class, 'markPaid']);

        // Commissions
        Route::get('/commissions',                      [CommissionController::class, 'index']);
        Route::post('/commissions',                     [CommissionController::class, 'store']);
        Route::put('/commissions/{commission}',         [CommissionController::class, 'update']);
        Route::delete('/commissions/{commission}',      [CommissionController::class, 'destroy']);
    });

    // Training – Knowledge Share routes
    Route::prefix('training')->group(function () {
        Route::get('/instructors', [TrainingProgramController::class, 'instructors']);
        Route::get('/programs', [TrainingProgramController::class, 'index']);
        Route::post('/programs', [TrainingProgramController::class, 'store']);
        Route::get('/programs/{trainingProgram}', [TrainingProgramController::class, 'show']);
        Route::put('/programs/{trainingProgram}', [TrainingProgramController::class, 'update']);
        Route::delete('/programs/{trainingProgram}', [TrainingProgramController::class, 'destroy']);

        // Lessons (per-program)
        Route::get('/programs/{trainingProgram}/lessons', [TrainingLessonController::class, 'index']);
        Route::post('/programs/{trainingProgram}/lessons', [TrainingLessonController::class, 'store']);
        Route::post('/programs/{trainingProgram}/lessons/reorder', [TrainingLessonController::class, 'reorder']);
        Route::put('/programs/{trainingProgram}/lessons/{lesson}', [TrainingLessonController::class, 'update']);
        Route::delete('/programs/{trainingProgram}/lessons/{lesson}', [TrainingLessonController::class, 'destroy']);

        // Enrollment & Progress
        Route::get('/my-enrollments', [TrainingEnrollmentController::class, 'myEnrollments']);
        Route::post('/programs/{trainingProgram}/enroll', [TrainingEnrollmentController::class, 'enroll']);
        Route::delete('/programs/{trainingProgram}/enroll', [TrainingEnrollmentController::class, 'unenroll']);
        Route::get('/programs/{trainingProgram}/my-progress', [TrainingEnrollmentController::class, 'myProgress']);
        Route::post('/programs/{trainingProgram}/lessons/{lesson}/complete', [TrainingEnrollmentController::class, 'completeLesson']);
        Route::delete('/programs/{trainingProgram}/lessons/{lesson}/complete', [TrainingEnrollmentController::class, 'uncompleteLesson']);

        Route::get('/consultants', [TrainingConsultingSessionController::class, 'consultants']);
        Route::get('/clients', [TrainingConsultingSessionController::class, 'clients']);
        Route::get('/consulting-sessions', [TrainingConsultingSessionController::class, 'index']);
        Route::post('/consulting-sessions', [TrainingConsultingSessionController::class, 'store']);
        Route::get('/consulting-sessions/{trainingConsultingSession}', [TrainingConsultingSessionController::class, 'show']);
        Route::put('/consulting-sessions/{trainingConsultingSession}', [TrainingConsultingSessionController::class, 'update']);
        Route::delete('/consulting-sessions/{trainingConsultingSession}', [TrainingConsultingSessionController::class, 'destroy']);

        // Knowledge share categories direct alias
        Route::get('/categories', [KnowledgeShareController::class, 'categories']);

        // Knowledge Shares (plural and singular endpoints)
        Route::get('/knowledge-shares', [KnowledgeShareController::class, 'index']);
        Route::get('/knowledge-shares/categories', [KnowledgeShareController::class, 'categories']);
        Route::get('/knowledge-shares/my-kpi', [KnowledgeShareController::class, 'myKpi']);
        Route::post('/knowledge-shares', [KnowledgeShareController::class, 'store']);
        Route::post('/knowledge-shares/new', [KnowledgeShareController::class, 'store']);
        Route::get('/knowledge-shares/{knowledgeShare}', [KnowledgeShareController::class, 'show']);
        Route::put('/knowledge-shares/{knowledgeShare}', [KnowledgeShareController::class, 'update']);
        Route::delete('/knowledge-shares/{knowledgeShare}', [KnowledgeShareController::class, 'destroy']);
        Route::post('/knowledge-shares/{knowledgeShare}/download', [KnowledgeShareController::class, 'download']);
        Route::post('/knowledge-shares/{knowledgeShare}/like', [KnowledgeShareController::class, 'toggleLike']);

        // Singular alias: /training/knowledge-share/*
        Route::get('/knowledge-share', [KnowledgeShareController::class, 'index']);
        Route::get('/knowledge-share/categories', [KnowledgeShareController::class, 'categories']);
        Route::get('/knowledge-share/my-kpi', [KnowledgeShareController::class, 'myKpi']);
        Route::post('/knowledge-share', [KnowledgeShareController::class, 'store']);
        Route::post('/knowledge-share/new', [KnowledgeShareController::class, 'store']);
        Route::get('/knowledge-share/{knowledgeShare}', [KnowledgeShareController::class, 'show']);
        Route::put('/knowledge-share/{knowledgeShare}', [KnowledgeShareController::class, 'update']);
        Route::delete('/knowledge-share/{knowledgeShare}', [KnowledgeShareController::class, 'destroy']);
        Route::post('/knowledge-share/{knowledgeShare}/download', [KnowledgeShareController::class, 'download']);
        Route::post('/knowledge-share/{knowledgeShare}/like', [KnowledgeShareController::class, 'toggleLike']);
    });

    // Top-level /api/knowledge-shares and /api/knowledge-share aliases
    Route::prefix('knowledge-shares')->group(function () {
        Route::get('/', [KnowledgeShareController::class, 'index']);
        Route::get('/categories', [KnowledgeShareController::class, 'categories']);
        Route::get('/my-kpi', [KnowledgeShareController::class, 'myKpi']);
        Route::post('/', [KnowledgeShareController::class, 'store']);
        Route::post('/new', [KnowledgeShareController::class, 'store']);
        Route::get('/{knowledgeShare}', [KnowledgeShareController::class, 'show']);
        Route::put('/{knowledgeShare}', [KnowledgeShareController::class, 'update']);
        Route::delete('/{knowledgeShare}', [KnowledgeShareController::class, 'destroy']);
        Route::post('/{knowledgeShare}/download', [KnowledgeShareController::class, 'download']);
        Route::post('/{knowledgeShare}/like', [KnowledgeShareController::class, 'toggleLike']);
    });
    Route::prefix('knowledge-share')->group(function () {
        Route::get('/', [KnowledgeShareController::class, 'index']);
        Route::get('/categories', [KnowledgeShareController::class, 'categories']);
        Route::get('/my-kpi', [KnowledgeShareController::class, 'myKpi']);
        Route::post('/', [KnowledgeShareController::class, 'store']);
        Route::post('/new', [KnowledgeShareController::class, 'store']);
        Route::get('/{knowledgeShare}', [KnowledgeShareController::class, 'show']);
        Route::put('/{knowledgeShare}', [KnowledgeShareController::class, 'update']);
        Route::delete('/{knowledgeShare}', [KnowledgeShareController::class, 'destroy']);
        Route::post('/{knowledgeShare}/download', [KnowledgeShareController::class, 'download']);
        Route::post('/{knowledgeShare}/like', [KnowledgeShareController::class, 'toggleLike']);
    });
    Route::get('/categories', [KnowledgeShareController::class, 'categories']);

    // ── Finance Module ────────────────────────────────────────────────────────
    Route::prefix('finance')->middleware('permission:finance.view,finance.dashboard.view,finance.income.view,finance.expense.view,finance.receivables.view,finance.payables.view,finance.categories.manage,finance.reports.view,finance.reports.generate,finance.reports.finalize,finance.reports.edit')->group(function () {
        // Dashboard
        Route::get('/dashboard', [\App\Http\Controllers\Api\Finance\FinanceDashboardController::class, 'index']);

        // Expense Categories
        Route::get('/categories', [\App\Http\Controllers\Api\Finance\ExpenseCategoryController::class, 'index']);
        Route::post('/categories', [\App\Http\Controllers\Api\Finance\ExpenseCategoryController::class, 'store']);
        Route::put('/categories/{id}', [\App\Http\Controllers\Api\Finance\ExpenseCategoryController::class, 'update']);
        Route::delete('/categories/{id}', [\App\Http\Controllers\Api\Finance\ExpenseCategoryController::class, 'destroy']);
        Route::get('/payroll/staff', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'payrollStaff']);
        Route::put('/payroll/staff/{id}/salary', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'updatePayrollStaffSalary']);

        // Income Records
        Route::get('/income', [\App\Http\Controllers\Api\Finance\IncomeRecordController::class, 'index']);
        Route::post('/income', [\App\Http\Controllers\Api\Finance\IncomeRecordController::class, 'store']);
        Route::get('/income/{id}', [\App\Http\Controllers\Api\Finance\IncomeRecordController::class, 'show']);
        Route::put('/income/{id}', [\App\Http\Controllers\Api\Finance\IncomeRecordController::class, 'update']);
        Route::delete('/income/{id}', [\App\Http\Controllers\Api\Finance\IncomeRecordController::class, 'destroy']);
        Route::post('/income/{id}/mark-paid', [\App\Http\Controllers\Api\Finance\IncomeRecordController::class, 'markPaid']);

        // Expense Records
        Route::get('/expenses', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'index']);
        Route::post('/expenses', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'store']);
        Route::post('/expenses/bulk-salary', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'bulkSalary']);
        Route::post('/expenses/bulk-mark-paid', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'bulkMarkPaid']);
        Route::get('/expenses/{id}', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'show']);
        Route::put('/expenses/{id}', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'update']);
        Route::delete('/expenses/{id}', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'destroy']);
        Route::post('/expenses/{id}/approve', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'approve']);
        Route::post('/expenses/{id}/reject', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'reject']);
        Route::post('/expenses/{id}/mark-paid', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'markPaid']);
        Route::post('/expenses/{id}/lock', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'lock']);
        Route::post('/expenses/{id}/unlock', [\App\Http\Controllers\Api\Finance\ExpenseRecordController::class, 'unlock']);

        // Expense Templates
        Route::get('/expense-templates', [\App\Http\Controllers\Api\Finance\ExpenseTemplateController::class, 'index']);
        Route::post('/expense-templates', [\App\Http\Controllers\Api\Finance\ExpenseTemplateController::class, 'store']);
        Route::post('/expense-templates/run-month', [\App\Http\Controllers\Api\Finance\ExpenseTemplateController::class, 'runMonth']);
        Route::put('/expense-templates/{id}', [\App\Http\Controllers\Api\Finance\ExpenseTemplateController::class, 'update']);
        Route::delete('/expense-templates/{id}', [\App\Http\Controllers\Api\Finance\ExpenseTemplateController::class, 'destroy']);

        // Receivables (read from income_records with outstanding balance)
        Route::get('/receivables', [\App\Http\Controllers\Api\Finance\ReceivableController::class, 'index']);

        // Payables
        Route::get('/payables', [\App\Http\Controllers\Api\Finance\PayableController::class, 'index']);
        Route::post('/payables', [\App\Http\Controllers\Api\Finance\PayableController::class, 'store']);
        Route::get('/payables/{id}', [\App\Http\Controllers\Api\Finance\PayableController::class, 'show']);
        Route::put('/payables/{id}', [\App\Http\Controllers\Api\Finance\PayableController::class, 'update']);
        Route::delete('/payables/{id}', [\App\Http\Controllers\Api\Finance\PayableController::class, 'destroy']);

        // Monthly Finance Reports
        Route::get('/reports/monthly', [\App\Http\Controllers\Api\Finance\MonthlyFinanceReportController::class, 'index']);
        Route::post('/reports/monthly/generate', [\App\Http\Controllers\Api\Finance\MonthlyFinanceReportController::class, 'generate']);
        Route::get('/reports/monthly/{id}', [\App\Http\Controllers\Api\Finance\MonthlyFinanceReportController::class, 'show']);
        Route::put('/reports/monthly/{id}', [\App\Http\Controllers\Api\Finance\MonthlyFinanceReportController::class, 'update']);
        Route::post('/reports/monthly/{id}/finalize', [\App\Http\Controllers\Api\Finance\MonthlyFinanceReportController::class, 'finalize']);
        Route::post('/reports/monthly/{reportId}/actions', [\App\Http\Controllers\Api\Finance\MonthlyFinanceReportController::class, 'storeAction']);
        Route::put('/reports/monthly/{reportId}/actions/{actionId}', [\App\Http\Controllers\Api\Finance\MonthlyFinanceReportController::class, 'updateAction']);
        Route::delete('/reports/monthly/{reportId}/actions/{actionId}', [\App\Http\Controllers\Api\Finance\MonthlyFinanceReportController::class, 'destroyAction']);
    });
});





