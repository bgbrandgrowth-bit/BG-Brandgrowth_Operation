<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Service;
use App\Models\ServicePackage;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ServicePackageController extends Controller
{
    public function index(Request $request)
    {
        $query = ServicePackage::with('services');

        if ($request->has('search')) {
            $search = $request->search;
            $query->where('name', 'like', "%{$search}%");
        }

        if ($request->has('status')) {
            $query->where('is_active', $request->status === 'active');
        }

        $packages = $query->latest()->get();

        return response()->json([
            'success' => true,
            'data' => $packages->map(function ($package) {
                return $this->formatPackage($package);
            }),
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'name'                   => 'required|string|max:255|unique:service_packages,name',
            'description'            => 'nullable|string',
            'price'                  => 'required|numeric|min:0',
            'duration'               => ['required', Rule::in(['monthly', 'project'])],
            'discount'               => 'nullable|integer|min:0|max:100',
            'is_popular'             => 'nullable|boolean',
            'is_active'              => 'nullable|boolean',
            'service_ids'            => 'nullable|array',
            'service_ids.*'          => 'exists:services,id',
            'service_quantities'     => 'nullable|array',
            'service_quantities.*'   => 'integer|min:1',
            'monthly_credits'        => 'nullable|integer|min:1',
            'topup_rate'             => 'nullable|numeric|min:0',
            'credit_rollover'        => 'nullable|boolean',
        ]);

        $serviceIds = (array) ($request->service_ids ?? []);
        $quantities = (array) ($request->service_quantities ?? []);
        $computedPrice = $this->calculatePackagePrice($serviceIds, $quantities);
        $isMonthly = $request->duration === 'monthly';
        $computedMonthlyCredits = $isMonthly
            ? $this->calculateMonthlyCreditsFromPrice($computedPrice)
            : (int) ($request->monthly_credits ?? 100);

        $discountedPrice = $computedPrice;
        $discount = (int) ($request->discount ?? 0);
        if ($discount > 0 && $discount <= 100) {
            $discountedPrice = $computedPrice * (1 - $discount / 100);
        }

        $package = ServicePackage::create([
            'name'            => $request->name,
            'slug'            => Str::slug($request->name),
            'description'     => $request->description,
            'price'           => $discountedPrice,
            'duration'        => $request->duration,
            'discount'        => $request->discount ?? 0,
            'is_popular'      => $request->is_popular ?? false,
            'is_active'       => $request->is_active ?? true,
            'quota_config'    => $request->has('quota_config') ? $request->quota_config : null,
            'monthly_credits' => $computedMonthlyCredits,
            'topup_rate'      => $request->topup_rate ?? 2.00,
            'credit_rollover' => $request->credit_rollover ?? false,
        ]);

        if ($request->has('service_ids')) {
            $syncData   = collect($serviceIds)->mapWithKeys(fn ($id) => [
                $id => ['qty' => (int) ($quantities[$id] ?? 1)],
            ])->all();
            $package->services()->sync($syncData);
        }

        $package->load('services');

        return response()->json([
            'success' => true,
            'message' => 'Package created successfully',
            'data'    => $this->formatPackage($package),
        ], 201);
    }

    public function show(string $id)
    {
        $package = ServicePackage::with('services')->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $this->formatPackage($package),
        ]);
    }

    public function update(Request $request, string $id)
    {
        $package = ServicePackage::findOrFail($id);

        $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('service_packages', 'name')->ignore($package->id)],
            'description' => 'nullable|string',
            'price' => 'sometimes|required|numeric|min:0',
            'duration' => ['sometimes', 'required', Rule::in(['monthly', 'project'])],
            'discount' => 'nullable|integer|min:0|max:100',
            'is_popular' => 'nullable|boolean',
            'is_active' => 'nullable|boolean',
            'service_ids'     => 'nullable|array',
            'service_ids.*'   => 'exists:services,id',
            'monthly_credits' => 'nullable|integer|min:1',
            'topup_rate'      => 'nullable|numeric|min:0',
            'credit_rollover' => 'nullable|boolean',
        ]);

        $data = $request->only([
            'name',
            'description',
            'price',
            'duration',
            'discount',
            'is_popular',
            'is_active',
            'monthly_credits',
            'topup_rate',
            'credit_rollover',
        ]);

        if ($request->has('quota_config')) {
            $data['quota_config'] = $request->quota_config;
        }

        if ($request->has('service_ids') || $request->has('discount')) {
            $serviceIds = (array) ($request->has('service_ids') ? $request->service_ids : $package->services->pluck('id')->toArray());
            
            // Map service quantities from request or pivot
            $quantities = [];
            if ($request->has('service_ids')) {
                $quantities = (array) ($request->service_quantities ?? []);
            } else {
                foreach ($package->services as $s) {
                    $quantities[$s->id] = (int) ($s->pivot->qty ?? 1);
                }
            }

            $discount = (int) ($request->has('discount') ? ($request->discount ?? 0) : $package->discount);
            $computedPrice = $this->calculatePackagePrice($serviceIds, $quantities);
            
            $nextDuration = $data['duration'] ?? $package->duration;
            if ($nextDuration === 'monthly') {
                $data['monthly_credits'] = $this->calculateMonthlyCreditsFromPrice($computedPrice);
            }

            if ($discount > 0 && $discount <= 100) {
                $computedPrice = $computedPrice * (1 - $discount / 100);
            }
            $data['price'] = $computedPrice;
        } else {
            $nextDuration = $data['duration'] ?? $package->duration;
            $nextPrice = (float) ($data['price'] ?? $package->price);
            if ($nextDuration === 'monthly') {
                $data['monthly_credits'] = $this->calculateMonthlyCreditsFromPrice($nextPrice);
            }
        }

        if ($request->has('name')) {
            $data['slug'] = Str::slug($request->name);
        }

        $package->update($data);

        if ($request->has('service_ids')) {
            $quantities = $request->service_quantities ?? [];
            $syncData   = collect($request->service_ids)->mapWithKeys(fn ($id) => [
                $id => ['qty' => (int) ($quantities[$id] ?? 1)],
            ])->all();
            $package->services()->sync($syncData);
        }

        $package->load('services');

        return response()->json([
            'success' => true,
            'message' => 'Package updated successfully',
            'data' => $this->formatPackage($package),
        ]);
    }

    public function destroy(string $id)
    {
        $package = ServicePackage::findOrFail($id);
        $package->delete();

        return response()->json([
            'success' => true,
            'message' => 'Package deleted successfully',
        ]);
    }

    private function calculatePackagePrice(array $serviceIds, array $quantities): float
    {
        if (empty($serviceIds)) {
            return 0.0;
        }

        $services = Service::query()
            ->whereIn('id', $serviceIds)
            ->get(['id', 'pricing_amount']);

        return (float) $services->reduce(function ($sum, $service) use ($quantities) {
            $qty = max(1, (int) ($quantities[$service->id] ?? 1));
            return $sum + ((float) $service->pricing_amount * $qty);
        }, 0.0);
    }

    private function calculateMonthlyCreditsFromPrice(float $price): int
    {
        return max(1, (int) round($price));
    }

    private function formatPackage(ServicePackage $package)
    {
        return [
            'id'              => $package->id,
            'name'            => $package->name,
            'slug'            => $package->slug,
            'description'     => $package->description,
            'price'           => (float) $package->price,
            'duration'        => $package->duration,
            'discount'        => $package->discount,
            'popular'         => $package->is_popular,
            'active'          => $package->is_active,
            'quota_config'    => $package->quota_config ?? [],
            'monthly_credits' => (int) ($package->monthly_credits ?? 100),
            'topup_rate'      => (float) ($package->topup_rate ?? 2.00),
            'credit_rollover' => (bool) $package->credit_rollover,
            'services'     => $package->services->map(function ($service) {
                return [
                    'id'       => $service->id,
                    'name'     => $service->name,
                    'category' => $service->category,
                    'qty'      => (int) ($service->pivot->qty ?? 1),
                    'pricing'  => [
                        'type'   => $service->pricing_type,
                        'amount' => (float) $service->pricing_amount,
                    ],
                ];
            }),
            'created_at'   => $package->created_at,
        ];
    }
}
