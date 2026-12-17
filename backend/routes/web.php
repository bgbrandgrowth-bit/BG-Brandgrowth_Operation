<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::get('/', function () {
    return view('welcome');
});

// Serve public storage files directly — workaround for PHP built-in server
// not following Windows junction points (created by `php artisan storage:link`).
$serveStorage = function (string $path) {
    $fullPath = storage_path('app/public/' . $path);

    if (!file_exists($fullPath) || !is_file($fullPath)) {
        abort(404);
    }

    $mime = mime_content_type($fullPath) ?: 'application/octet-stream';

    return response()->file($fullPath, [
        'Content-Type'  => $mime,
        'Cache-Control' => 'public, max-age=86400',
    ]);
};

Route::get('/storage-file/{path}', $serveStorage)->where('path', '.*');
Route::get('/storage/{path}', $serveStorage)->where('path', '.*');

// Monthly Digital Client Report HTML view (exact replica of template)
Route::get('/reports/monthly-client/view', [\App\Http\Controllers\Api\Reports\MonthlyClientReportController::class, 'html']);

