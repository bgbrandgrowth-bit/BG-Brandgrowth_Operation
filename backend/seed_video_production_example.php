<?php

require __DIR__ . '/vendor/autoload.php';
$app = require __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use App\Models\CrmContract;
use App\Models\ProdDeliverable;
use App\Models\ProdRequestInbox;
use App\Models\User;
use App\Models\VideoProduction;
use App\Models\VideoProductionCast;
use App\Models\VideoProductionChecklist;
use App\Models\VideoProductionLocation;
use App\Models\VideoProductionProp;
use App\Models\VideoProductionScene;
use App\Models\VideoProductionShot;

$contract = CrmContract::query()->with('client')->orderByDesc('id')->first();

if (!$contract) {
    echo "No crm_contracts found. Create at least one client + contract first.\n";
    exit(1);
}

$clientId = $contract->crm_client_id;
$userId = User::query()->orderBy('id')->value('id');

$runKey = now()->format('Ymd-His') . '-' . str_pad((string) random_int(1, 9999), 4, '0', STR_PAD_LEFT);

$deliverableName = "Client Testimonial Video - Q2 2026 ({$runKey})";
$requestTitle = "Request: Client Testimonial Video (Q2 2026) [{$runKey}]";
$productionTitle = "Production Example - Client Testimonial Q2 2026 [{$runKey}]";

$deliverable = ProdDeliverable::query()->create([
    'crm_contract_id' => $contract->id,
    'name' => $deliverableName,
    'type' => 'video',
    'status' => 'in_progress',
    'due_date' => now()->addDays(14)->toDateString(),
    'notes' => 'Sample deliverable created for studio production linking test.',
]);

$request = ProdRequestInbox::query()->create([
    'crm_contract_id' => $contract->id,
    'title' => $requestTitle,
    'type' => 'video',
    'description' => 'Client requested a testimonial video featuring key customers.',
    'status' => 'approved',
    'source' => 'internal',
    'requested_by' => 'QA Seeder',
    'converted_deliverable_id' => $deliverable->id,
    'notes' => 'Sample request created for linked production demo.',
]);

$production = VideoProduction::query()->create([
    'title' => $productionTitle,
    'crm_contract_id' => $contract->id,
    'status' => 'pre_production',
    'video_type' => 'testimonial',
    'prod_deliverable_id' => $deliverable->id,
    'prod_request_id' => $request->id,
    'crm_client_id' => $clientId,
    'director' => 'Studio Team Lead',
    'format' => '4K 16:9',
    'duration_min' => 3,
    'shoot_date' => now()->addDays(7)->toDateString(),
    'wrap_date' => now()->addDays(10)->toDateString(),
    'brief' => 'Capture authentic customer success stories in a short testimonial format.',
    'internal_notes' => 'Use this record to verify Linked Deliverable and Linked Request pickers.',
    'materials' => [
        ['name' => 'Camera Sony A7S III', 'qty' => 1, 'category' => 'Camera'],
        ['name' => 'Lavalier Mic Set', 'qty' => 2, 'category' => 'Audio'],
    ],
    'created_by' => $userId,
]);

// Scene 1
$scene1 = VideoProductionScene::query()->create([
    'video_production_id' => $production->id,
    'scene_number' => 1,
    'name' => 'Opening - Client Office Establishing',
    'description' => 'Establish the office environment and introduce the client brand.',
    'script_text' => 'VO: At Test1, innovation starts with people and purpose.',
    'location_name' => 'Test1 HQ Lobby',
    'time_of_day' => 'morning',
    'interior_exterior' => 'INT',
    'duration_min' => 1,
    'sort_order' => 1,
]);

VideoProductionShot::query()->create([
    'scene_id' => $scene1->id,
    'video_production_id' => $production->id,
    'shot_number' => 1,
    'shot_type' => 'wide',
    'camera_angle' => 'eye_level',
    'camera_movement' => 'tracking',
    'duration_sec' => 8,
    'description' => 'Tracking entrance shot through the lobby.',
    'notes' => 'Use gimbal for smooth movement.',
    'sort_order' => 1,
]);

VideoProductionShot::query()->create([
    'scene_id' => $scene1->id,
    'video_production_id' => $production->id,
    'shot_number' => 2,
    'shot_type' => 'close_up',
    'camera_angle' => 'eye_level',
    'camera_movement' => 'static',
    'duration_sec' => 6,
    'description' => 'Close-up of branded wall logo.',
    'notes' => 'Use 50mm lens.',
    'sort_order' => 2,
]);

// Scene 2
$scene2 = VideoProductionScene::query()->create([
    'video_production_id' => $production->id,
    'scene_number' => 2,
    'name' => 'Customer Interview',
    'description' => 'Interview segment with customer success story.',
    'script_text' => 'Interview prompt: How did Test1 improve your workflow?',
    'location_name' => 'Meeting Room A',
    'time_of_day' => 'afternoon',
    'interior_exterior' => 'INT',
    'duration_min' => 2,
    'sort_order' => 2,
]);

VideoProductionShot::query()->create([
    'scene_id' => $scene2->id,
    'video_production_id' => $production->id,
    'shot_number' => 1,
    'shot_type' => 'medium',
    'camera_angle' => 'eye_level',
    'camera_movement' => 'static',
    'duration_sec' => 15,
    'description' => 'Primary interview framing.',
    'notes' => 'Subject on left third, soft key light.',
    'sort_order' => 1,
]);

VideoProductionShot::query()->create([
    'scene_id' => $scene2->id,
    'video_production_id' => $production->id,
    'shot_number' => 2,
    'shot_type' => 'cutaway',
    'camera_angle' => 'high_angle',
    'camera_movement' => 'pan',
    'duration_sec' => 7,
    'description' => 'Cutaway to hands using dashboard on laptop.',
    'notes' => 'Slow pan left to right.',
    'sort_order' => 2,
]);

VideoProductionCast::query()->create([
    'video_production_id' => $production->id,
    'name' => 'Alicia Hartono',
    'character_name' => 'Client Representative',
    'role' => 'Interview Subject',
    'is_external' => true,
    'user_id' => null,
    'email' => 'alicia@example.test',
    'phone' => '+628111111111',
    'call_time' => '09:00',
    'scene_ids' => [$scene2->id],
    'costume_notes' => 'Business casual, neutral colors.',
    'notes' => 'Confirm release form before shooting.',
]);

VideoProductionCast::query()->create([
    'video_production_id' => $production->id,
    'name' => 'Rizky Pratama',
    'character_name' => 'Host',
    'role' => 'Presenter',
    'is_external' => false,
    'user_id' => $userId,
    'email' => null,
    'phone' => null,
    'call_time' => '08:30',
    'scene_ids' => [$scene1->id, $scene2->id],
    'costume_notes' => 'Brand polo shirt.',
    'notes' => 'Open and close the segment.',
]);

VideoProductionProp::query()->create([
    'video_production_id' => $production->id,
    'scene_id' => $scene1->id,
    'name' => 'Company Logo Standee',
    'quantity' => 1,
    'responsible_person' => 'Set Team',
    'is_acquired' => true,
    'notes' => 'Place near lobby entrance.',
]);

VideoProductionProp::query()->create([
    'video_production_id' => $production->id,
    'scene_id' => $scene2->id,
    'name' => 'Interview Chair Set',
    'quantity' => 2,
    'responsible_person' => 'Studio Team Lead',
    'is_acquired' => false,
    'notes' => 'Prepare before 10:00 AM.',
]);

VideoProductionLocation::query()->create([
    'video_production_id' => $production->id,
    'name' => 'Test1 HQ Lobby',
    'address' => 'Jl. Example No. 123, Jakarta',
    'map_url' => 'https://maps.google.com/?q=Jakarta',
    'shoot_date' => now()->addDays(7)->toDateString(),
    'call_time' => '08:00',
    'notes' => 'Need access card from building management.',
]);

VideoProductionLocation::query()->create([
    'video_production_id' => $production->id,
    'name' => 'Meeting Room A',
    'address' => 'Test1 HQ, Floor 5',
    'map_url' => null,
    'shoot_date' => now()->addDays(7)->toDateString(),
    'call_time' => '10:00',
    'notes' => 'Keep room quiet during interview takes.',
]);

VideoProductionChecklist::query()->create([
    'video_production_id' => $production->id,
    'title' => 'Confirm client interview questions',
    'phase' => 'pre_production',
    'is_done' => true,
    'assigned_to' => $userId,
    'due_date' => now()->addDays(2)->toDateString(),
    'notes' => 'Approved by account manager.',
    'sort_order' => 1,
]);

VideoProductionChecklist::query()->create([
    'video_production_id' => $production->id,
    'title' => 'Record interview audio backup',
    'phase' => 'production',
    'is_done' => false,
    'assigned_to' => $userId,
    'due_date' => now()->addDays(7)->toDateString(),
    'notes' => 'Use dual-system recording.',
    'sort_order' => 2,
]);

VideoProductionChecklist::query()->create([
    'video_production_id' => $production->id,
    'title' => 'Deliver first cut for review',
    'phase' => 'post_production',
    'is_done' => false,
    'assigned_to' => $userId,
    'due_date' => now()->addDays(10)->toDateString(),
    'notes' => 'Share with PM and client contact.',
    'sort_order' => 3,
]);

echo "Sample data ready:\n";
echo "- Contract ID: {$contract->id}\n";
echo "- Client: " . ($contract->client->company_name ?? 'N/A') . "\n";
echo "- Deliverable ID: {$deliverable->id} ({$deliverable->name})\n";
echo "- Request ID: {$request->id} ({$request->title})\n";
echo "- Production ID: {$production->id} ({$production->title})\n";
echo "\nFINAL_JSON:\n";
echo json_encode([
    'run_key' => $runKey,
    'contract_id' => $contract->id,
    'client_name' => $contract->client->company_name ?? 'N/A',
    'deliverable' => [
        'id' => $deliverable->id,
        'name' => $deliverable->name,
        'type' => $deliverable->type,
        'status' => $deliverable->status,
    ],
    'request' => [
        'id' => $request->id,
        'title' => $request->title,
        'status' => $request->status,
    ],
    'production' => [
        'id' => $production->id,
        'title' => $production->title,
        'prod_deliverable_id' => $production->prod_deliverable_id,
        'prod_request_id' => $production->prod_request_id,
    ],
    'counts' => [
        'scenes' => 2,
        'shots' => 4,
        'cast' => 2,
        'props' => 2,
        'locations' => 2,
        'checklist' => 3,
    ],
], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
