<?php

namespace App\Http\Controllers\Api\Crm;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\CrmClient;
use App\Models\User;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class CrmClientController extends Controller
{
    /** GET /crm/clients */
    public function index(Request $request)
    {
        $search  = $request->query('search');
        $type    = $request->query('type');    // 'lead', 'client', or null (all)
        $userId  = $request->query('user_id'); // look up CRM client linked to a system user

        $clients = CrmClient::withCount(['contracts', 'invoices'])
            ->when($type,   fn ($q) => $q->where('type', $type))
            ->when($userId, fn ($q) => $q->where('user_id', $userId))
            ->when($search, fn ($q) => $q->where(fn ($q2) => $q2
                ->where('company_name', 'like', "%{$search}%")
                ->orWhere('contact_name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")))
            ->orderBy('company_name')
            ->get()
            ->map(fn ($c) => $this->format($c));

        return response()->json(['success' => true, 'data' => $clients]);
    }

    /** GET /crm/clients/{id} */
    public function show(int $id)
    {
        $client = CrmClient::withCount(['contracts', 'invoices'])
            ->with(['contracts:id,crm_client_id,title,status,value,contract_type,start_date,end_date'])
            ->findOrFail($id);

        return response()->json(['success' => true, 'data' => $this->format($client)]);
    }

    /** POST /crm/clients */
    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'company_name' => 'required|string|max:255',
            'contact_name' => 'required|string|max:255',
            'email'        => 'nullable|email|max:255',
            'phone'        => 'required|string|max:50',
            'source'       => 'required|string|max:100',
            'service_type' => 'nullable|string|max:100',
            'service_id'   => 'nullable|exists:services,id',
            'package_id'   => 'nullable|exists:service_packages,id',
            'type'         => 'nullable|in:lead,client',
            'website'      => 'nullable|string|max:255',
            'industry'     => 'nullable|string|max:100',
            'country'      => 'nullable|string|max:100',
            'notes'        => 'nullable|string',
        ]);

        if ($v->fails()) {
            $message = 'Validation failed: ' . implode(' ', $v->errors()->all());
            return response()->json(['success' => false, 'message' => $message, 'errors' => $v->errors()], 422);
        }

        $data = $v->validated();
        $data['company_name'] = trim($data['company_name']);
        $data['type'] ??= 'client';

        $exists = CrmClient::whereRaw('LOWER(company_name) = ?', [strtolower($data['company_name'])])
            ->whereNull('deleted_at')
            ->exists();
        if ($exists) {
            return response()->json([
                'success' => false,
                'message' => 'Client already exists',
            ], 409);
        }
        $client = CrmClient::create($data);

        // Auto-create a system User account with the 'client' role when an email is given
        $tempPassword = null;
        if (!empty($data['email'])) {
            $existingUser = User::where('email', $data['email'])->first();
            if (!$existingUser) {
                $tempPassword = Str::random(12);
                $newUser = User::create([
                    'name'      => $data['contact_name'],
                    'email'     => $data['email'],
                    'password'  => Hash::make($tempPassword),
                    'is_active' => true,
                ]);
                $clientRole = Role::where('slug', 'client')->first();
                if ($clientRole) {
                    $newUser->roles()->attach($clientRole);
                }
                $client->update(['user_id' => $newUser->id]);
            } else {
                // Link existing user and ensure they have client role
                $clientRole = Role::where('slug', 'client')->first();
                if ($clientRole && !$existingUser->roles()->where('slug', 'client')->exists()) {
                    $existingUser->roles()->attach($clientRole);
                }
                $client->update(['user_id' => $existingUser->id]);
            }
        }

        $response = [
            'success' => true,
            'message' => 'Client created',
            'data'    => $this->format($client->loadCount(['contracts', 'invoices'])),
        ];
        if ($tempPassword) {
            $response['temp_password'] = $tempPassword; // admin can share this with the client
        }

        ActivityLog::record('created', $client, [], $client->fresh()->toArray());

        return response()->json($response, 201);
    }

    /** PUT /crm/clients/{id} */
    public function update(Request $request, int $id)
    {
        $client = CrmClient::findOrFail($id);
        $before = $client->toArray();

        $v = Validator::make($request->all(), [
            'company_name' => 'sometimes|required|string|max:255',
            'contact_name' => 'sometimes|required|string|max:255',
            'email'        => 'nullable|email|max:255',
            'phone'        => 'sometimes|required|string|max:50',
            'source'       => 'sometimes|required|string|max:100',
            'service_type' => 'nullable|string|max:100',
            'service_id'   => 'nullable|exists:services,id',
            'package_id'   => 'nullable|exists:service_packages,id',
            'type'         => 'sometimes|in:lead,client',
            'website'      => 'nullable|string|max:255',
            'industry'     => 'nullable|string|max:100',
            'country'      => 'nullable|string|max:100',
            'notes'        => 'nullable|string',
        ]);

        if ($v->fails()) {
            $message = 'Validation failed: ' . implode(' ', $v->errors()->all());
            return response()->json(['success' => false, 'message' => $message, 'errors' => $v->errors()], 422);
        }

        $data = $v->validated();
        if (isset($data['company_name'])) {
            $data['company_name'] = trim($data['company_name']);
            $exists = CrmClient::whereRaw('LOWER(company_name) = ?', [strtolower($data['company_name'])])
                ->whereNull('deleted_at')
                ->where('id', '!=', $client->id)
                ->exists();
            if ($exists) {
                return response()->json([
                    'success' => false,
                    'message' => 'Client already exists',
                ], 409);
            }
        }

        $client->update($data);

        ActivityLog::record('updated', $client, $before, $client->fresh()->toArray());

        return response()->json([
            'success' => true,
            'message' => 'Client updated',
            'data'    => $this->format($client->loadCount(['contracts', 'invoices'])),
        ]);
    }

    /** DELETE /crm/clients/{id} */
    public function destroy(int $id)
    {
        $client = CrmClient::findOrFail($id);
        $before = $client->toArray();
        $client->delete();

        ActivityLog::record('deleted', $client, $before);

        return response()->json(['success' => true, 'message' => 'Client deleted']);
    }

    private function format(CrmClient $c): array
    {
        return [
            'id'               => $c->id,
            'type'             => $c->type ?? 'client',
            'lead_id'          => $c->lead_id,
            'company_name'     => $c->company_name,
            'contact_name'     => $c->contact_name,
            'email'            => $c->email,
            'phone'            => $c->phone,
            'source'           => $c->source,
            'service_type'     => $c->service_type,
            'service_id'       => $c->service_id,
            'package_id'       => $c->package_id,
            'website'          => $c->website,
            'industry'         => $c->industry,
            'country'          => $c->country,
            'notes'            => $c->notes,
            'contracts_count'  => $c->contracts_count ?? 0,
            'invoices_count'   => $c->invoices_count ?? 0,
            'contracts'        => $c->relationLoaded('contracts') ? $c->contracts : [],
            'created_at'       => $c->created_at,
            'updated_at'       => $c->updated_at,
            // Portal access fields
            'has_account'        => (bool) $c->user_id,
            'portal_active'      => $c->portal_token && $c->portal_token_expires_at && $c->portal_token_expires_at->gt(now()),
            'portal_expires_at'  => $c->portal_token_expires_at?->toDateTimeString(),
            'telegram_connected' => (bool) $c->telegram_chat_id,
            'telegram_chat_id'   => $c->telegram_chat_id,
            'user_id'            => $c->user_id,
        ];
    }
}
