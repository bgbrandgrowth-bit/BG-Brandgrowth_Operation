<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Quotation;
use App\Models\CrmClient;
use App\Models\ServicePackage;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;

class QuotationController extends Controller
{
    public function index(Request $request)
    {
        $query = Quotation::with(['crmClient', 'servicePackage', 'creator']);

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('quote_number', 'like', "%{$search}%")
                  ->orWhere('client_name', 'like', "%{$search}%")
                  ->orWhere('client_company', 'like', "%{$search}%");
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        $quotations = $query->orderBy('created_at', 'desc')->paginate($request->get('per_page', 20));

        return response()->json($quotations);
    }

    public function analytics()
    {
        $totalQuotes = Quotation::count();
        $totalValue = Quotation::sum('total_amount');
        
        $acceptedCount = Quotation::where('status', 'accepted')->count();
        $acceptedValue = Quotation::where('status', 'accepted')->sum('total_amount');
        
        $conversionRate = $totalQuotes > 0 ? round(($acceptedCount / $totalQuotes) * 100, 1) : 0;
        $avgQuoteValue = $totalQuotes > 0 ? round($totalValue / $totalQuotes, 2) : 0;
        
        $statusBreakdown = [
            'draft' => Quotation::where('status', 'draft')->count(),
            'sent' => Quotation::where('status', 'sent')->count(),
            'accepted' => $acceptedCount,
            'rejected' => Quotation::where('status', 'rejected')->count(),
            'expired' => Quotation::where('status', 'expired')->count(),
        ];

        // Popular Service Packages
        $popularPackages = Quotation::whereNotNull('package_name')
            ->select('package_name', DB::raw('count(*) as count'), DB::raw('sum(total_amount) as total_val'))
            ->groupBy('package_name')
            ->orderByDesc('count')
            ->limit(5)
            ->get();

        return response()->json([
            'total_quotes' => $totalQuotes,
            'total_value' => round($totalValue, 2),
            'accepted_count' => $acceptedCount,
            'accepted_value' => round($acceptedValue, 2),
            'conversion_rate' => $conversionRate,
            'avg_quote_value' => $avgQuoteValue,
            'status_breakdown' => $statusBreakdown,
            'popular_packages' => $popularPackages,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'crm_client_id' => 'nullable|exists:crm_clients,id',
            'client_name' => 'required|string|max:255',
            'client_company' => 'nullable|string|max:255',
            'client_email' => 'nullable|email|max:255',
            'client_phone' => 'nullable|string|max:50',
            'client_address' => 'nullable|string|max:500',
            'service_package_id' => 'nullable|exists:service_packages,id',
            'package_name' => 'nullable|string|max:255',
            'status' => 'nullable|string|in:draft,sent,accepted,rejected,expired',
            'subtotal' => 'required|numeric|min:0',
            'discount_amount' => 'nullable|numeric|min:0',
            'tax_percent' => 'nullable|numeric|min:0|max:100',
            'tax_amount' => 'nullable|numeric|min:0',
            'total_amount' => 'required|numeric|min:0',
            'currency' => 'nullable|string|max:10',
            'total_monthly_credits' => 'nullable|integer|min:0',
            'total_savings' => 'nullable|numeric|min:0',
            'valid_until' => 'nullable|date',
            'payment_terms' => 'nullable|string|max:255',
            'notes' => 'nullable|string',
            'terms' => 'nullable|string',
            'items' => 'required|array',
        ]);

        $year = date('Y');
        $count = Quotation::whereYear('created_at', $year)->count() + 1;
        $validated['quote_number'] = sprintf('BG-Q-%s-%03d', $year, $count);
        $validated['created_by'] = auth()->id();
        $validated['status'] = $validated['status'] ?? 'draft';

        $quotation = Quotation::create($validated);

        return response()->json([
            'message' => 'Quotation created successfully',
            'data' => $quotation->load(['crmClient', 'servicePackage']),
        ], 201);
    }

    public function show($id)
    {
        $quotation = Quotation::with(['crmClient', 'servicePackage', 'creator'])->findOrFail($id);
        return response()->json(['data' => $quotation]);
    }

    public function update(Request $request, $id)
    {
        $quotation = Quotation::findOrFail($id);

        $validated = $request->validate([
            'crm_client_id' => 'nullable|exists:crm_clients,id',
            'client_name' => 'sometimes|required|string|max:255',
            'client_company' => 'nullable|string|max:255',
            'client_email' => 'nullable|email|max:255',
            'client_phone' => 'nullable|string|max:50',
            'client_address' => 'nullable|string|max:500',
            'service_package_id' => 'nullable|exists:service_packages,id',
            'package_name' => 'nullable|string|max:255',
            'status' => 'nullable|string|in:draft,sent,accepted,rejected,expired',
            'subtotal' => 'sometimes|required|numeric|min:0',
            'discount_amount' => 'nullable|numeric|min:0',
            'tax_percent' => 'nullable|numeric|min:0|max:100',
            'tax_amount' => 'nullable|numeric|min:0',
            'total_amount' => 'sometimes|required|numeric|min:0',
            'currency' => 'nullable|string|max:10',
            'total_monthly_credits' => 'nullable|integer|min:0',
            'total_savings' => 'nullable|numeric|min:0',
            'valid_until' => 'nullable|date',
            'payment_terms' => 'nullable|string|max:255',
            'notes' => 'nullable|string',
            'terms' => 'nullable|string',
            'items' => 'nullable|array',
        ]);

        $quotation->update($validated);

        return response()->json([
            'message' => 'Quotation updated successfully',
            'data' => $quotation->fresh(['crmClient', 'servicePackage']),
        ]);
    }

    public function destroy($id)
    {
        $quotation = Quotation::findOrFail($id);
        $quotation->delete();

        return response()->json(['message' => 'Quotation deleted successfully']);
    }
}
