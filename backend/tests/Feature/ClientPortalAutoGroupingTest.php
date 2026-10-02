<?php

namespace Tests\Feature;

use App\Models\CrmClient;
use App\Models\CrmContract;
use App\Models\CrmInvoice;
use App\Models\CrmInvoiceItem;
use App\Models\ProdRequestInbox;
use App\Models\Service;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClientPortalAutoGroupingTest extends TestCase
{
    use RefreshDatabase;

    protected CrmClient $client;
    protected User $user;
    protected Service $service1;
    protected Service $service2;

    protected function setUp(): void
    {
        parent::setUp();

        // Create a test client
        $this->client = CrmClient::create([
            'company_name' => 'Test Client Corp',
            'email' => 'client@test.com',
            'is_active' => true,
        ]);

        // Create a test user with client association
        $this->user = User::factory()->create([
            'email' => 'user@client.com',
            'is_active' => true,
        ]);

        // Create services
        $this->service1 = Service::create([
            'name' => 'Instagram Reels',
            'description' => 'Social media reels',
            'pricing_amount' => 500,
            'is_active' => true,
        ]);

        $this->service2 = Service::create([
            'name' => 'Logo Design',
            'description' => 'Professional logo',
            'pricing_amount' => 800,
            'is_active' => true,
        ]);

        $this->withoutMiddleware();
    }

    /**
     * Test: Single request creates monthly contract and invoice
     */
    public function testSingleRequestCreatesMonthlyContractAndInvoice(): void
    {
        $dueDate = Carbon::parse('2026-04-15');
        
        $response = $this->postJson('/api/client-portal/submit-request', [
            'crm_client_id' => $this->client->id,
            'service_id' => $this->service1->id,
            'title' => 'Instagram Reels - April Campaign',
            'due_date' => $dueDate->toDateString(),
        ]);

        $response->assertStatus(201);
        
        $data = $response->json('data');
        
        // Verify response includes contract and invoice details
        $this->assertArrayHasKey('contract_title', $data);
        $this->assertArrayHasKey('invoice_number', $data);
        $this->assertEquals('Test Client Corp_April 2026', $data['contract_title']);
        
        // Verify contract was created with monthly naming
        $contract = CrmContract::where('title', 'Test Client Corp_April 2026')->first();
        $this->assertNotNull($contract);
        $this->assertEquals($this->client->id, $contract->crm_client_id);
        
        // Verify invoice was created with correct due date
        $invoice = CrmInvoice::where('crm_contract_id', $contract->id)->first();
        $this->assertNotNull($invoice);
        $this->assertTrue($invoice->due_date->isSameDay($dueDate->endOfMonth()));
        
        // Verify line item was created
        $lineItem = CrmInvoiceItem::where('crm_invoice_id', $invoice->id)->first();
        $this->assertNotNull($lineItem);
        $this->assertEquals($this->service1->id, $lineItem->service_id);
        $this->assertEquals($this->service1->pricing_amount, $lineItem->price);
    }

    /**
     * Test: Two requests in same month group into one contract and invoice
     */
    public function testTwoRequestsSameMonthGroupedIntoOneInvoice(): void
    {
        // First request - April 15
        $aprilDate1 = Carbon::parse('2026-04-15');
        $response1 = $this->postJson('/api/client-portal/submit-request', [
            'crm_client_id' => $this->client->id,
            'service_id' => $this->service1->id,
            'title' => 'Instagram Reels - April',
            'due_date' => $aprilDate1->toDateString(),
        ]);

        $response1->assertStatus(201);
        $data1 = $response1->json('data');
        $contractId1 = $data1['contract_id'];
        $invoiceId1 = $data1['invoice_id'];

        // Second request - April 28 (same month)
        $aprilDate2 = Carbon::parse('2026-04-28');
        $response2 = $this->postJson('/api/client-portal/submit-request', [
            'crm_client_id' => $this->client->id,
            'service_id' => $this->service2->id,
            'title' => 'Logo Design - April',
            'due_date' => $aprilDate2->toDateString(),
        ]);

        $response2->assertStatus(201);
        $data2 = $response2->json('data');

        // Verify same contract was reused
        $this->assertEquals($contractId1, $data2['contract_id']);
        $this->assertEquals('Test Client Corp_April 2026', $data2['contract_title']);

        // Verify same invoice was reused
        $this->assertEquals($invoiceId1, $data2['invoice_id']);

        // Verify invoice now has 2 line items
        $invoice = CrmInvoice::find($invoiceId1);
        $this->assertEquals(2, $invoice->invoice_items()->count());
        
        // Verify both services are in the invoice
        $serviceIds = $invoice->invoice_items()->pluck('service_id')->toArray();
        $this->assertContains($this->service1->id, $serviceIds);
        $this->assertContains($this->service2->id, $serviceIds);
        
        // Verify total is sum of both services
        $expectedTotal = $this->service1->pricing_amount + $this->service2->pricing_amount;
        $this->assertEquals($expectedTotal, $invoice->total);
    }

    /**
     * Test: Two requests in different months create separate contracts and invoices
     */
    public function testTwoRequestsDifferentMonthsCreateSeparateContracts(): void
    {
        // First request - April 15
        $aprilDate = Carbon::parse('2026-04-15');
        $response1 = $this->postJson('/api/client-portal/submit-request', [
            'crm_client_id' => $this->client->id,
            'service_id' => $this->service1->id,
            'title' => 'April Service',
            'due_date' => $aprilDate->toDateString(),
        ]);

        $response1->assertStatus(201);
        $data1 = $response1->json('data');
        $aprilContractTitle = $data1['contract_title'];

        // Second request - May 10 (different month)
        $mayDate = Carbon::parse('2026-05-10');
        $response2 = $this->postJson('/api/client-portal/submit-request', [
            'crm_client_id' => $this->client->id,
            'service_id' => $this->service2->id,
            'title' => 'May Service',
            'due_date' => $mayDate->toDateString(),
        ]);

        $response2->assertStatus(201);
        $data2 = $response2->json('data');
        $mayContractTitle = $data2['contract_title'];

        // Verify different contracts created
        $this->assertEquals('Test Client Corp_April 2026', $aprilContractTitle);
        $this->assertEquals('Test Client Corp_May 2026', $mayContractTitle);
        $this->assertNotEquals($data1['contract_id'], $data2['contract_id']);

        // Verify different invoices created
        $this->assertNotEquals($data1['invoice_id'], $data2['invoice_id']);

        // Verify correct number of invoices
        $invoices = CrmInvoice::whereHas('contract', function ($q) {
            $q->where('crm_client_id', $this->client->id);
        })->get();
        $this->assertEquals(2, $invoices->count());
    }

    /**
     * Test: Duplicate request in same month is rejected with 409
     */
    public function testDuplicateRequestReturns409(): void
    {
        $dueDate = Carbon::parse('2026-04-15');
        
        // First request
        $response1 = $this->postJson('/api/client-portal/submit-request', [
            'crm_client_id' => $this->client->id,
            'service_id' => $this->service1->id,
            'title' => 'April Service',
            'due_date' => $dueDate->toDateString(),
        ]);

        $response1->assertStatus(201);

        // Duplicate request (same service, title, due_date within same month)
        $response2 = $this->postJson('/api/client-portal/submit-request', [
            'crm_client_id' => $this->client->id,
            'service_id' => $this->service1->id,
            'title' => 'April Service',
            'due_date' => $dueDate->toDateString(),
        ]);

        $response2->assertStatus(409);
        $response2->assertJsonStructure([
            'message',
        ]);
    }

    /**
     * Test: Invoice status normalization (sent -> pending)
     */
    public function testInvoiceStatusNormalization(): void
    {
        // Create a contract and invoice manually
        $contract = CrmContract::create([
            'crm_client_id' => $this->client->id,
            'title' => 'Test_April 2026',
            'is_active' => true,
        ]);

        $invoice = CrmInvoice::create([
            'crm_contract_id' => $contract->id,
            'invoice_number' => 'INV-001',
            'due_date' => Carbon::parse('2026-04-30'),
            'issue_date' => Carbon::parse('2026-04-01'),
            'status' => 'sent', // Backend status
        ]);

        // Fetch via API
        $response = $this->getJson('/api/client-portal/my-invoices?crm_client_id=' . $this->client->id);

        $response->assertStatus(200);
        $invoices = $response->json('data');
        
        // Find our invoice
        $apiInvoice = collect($invoices)->firstWhere('id', $invoice->id);
        
        // Verify status is normalized to 'pending' for client view
        $this->assertEquals('pending', $apiInvoice['status']);
        // Verify raw_status is preserved
        $this->assertEquals('sent', $apiInvoice['raw_status']);
    }

    /**
     * Test: myRequests returns contract_title and invoice_number
     */
    public function testMyRequestsReturnsContractAndInvoiceInfo(): void
    {
        $dueDate = Carbon::parse('2026-04-15');
        
        $response = $this->postJson('/api/client-portal/submit-request', [
            'crm_client_id' => $this->client->id,
            'service_id' => $this->service1->id,
            'title' => 'April Service',
            'due_date' => $dueDate->toDateString(),
        ]);

        $response->assertStatus(201);

        // Fetch requests via API
        $requestsResponse = $this->getJson('/api/client-portal/my-requests?crm_client_id=' . $this->client->id);

        $requestsResponse->assertStatus(200);
        $requests = $requestsResponse->json('data');

        $this->assertNotEmpty($requests);
        $request = $requests[0];

        // Verify contract_title and invoice_number are present
        $this->assertArrayHasKey('contract_title', $request);
        $this->assertArrayHasKey('invoice_number', $request);
        $this->assertEquals('Test Client Corp_April 2026', $request['contract_title']);
        $this->assertNotNull($request['invoice_number']);
    }

    /**
     * Test: Billing outstanding total includes sent, pending, and overdue
     */
    public function testBillingOutstandingTotalCalculation(): void
    {
        // Create multiple invoices with different statuses
        $contract = CrmContract::create([
            'crm_client_id' => $this->client->id,
            'title' => 'Test_April 2026',
            'is_active' => true,
        ]);

        // Invoice 1: sent status (should be pending for client, included in outstanding)
        $invoice1 = CrmInvoice::create([
            'crm_contract_id' => $contract->id,
            'invoice_number' => 'INV-001',
            'due_date' => Carbon::parse('2026-04-30'),
            'issue_date' => Carbon::parse('2026-04-01'),
            'status' => 'sent',
            'total' => 1000,
        ]);

        // Invoice 2: paid status (should NOT be included in outstanding)
        $invoice2 = CrmInvoice::create([
            'crm_contract_id' => $contract->id,
            'invoice_number' => 'INV-002',
            'due_date' => Carbon::parse('2026-03-31'),
            'issue_date' => Carbon::parse('2026-03-01'),
            'status' => 'paid',
            'total' => 500,
        ]);

        // Invoice 3: overdue status (should be included in outstanding)
        $invoice3 = CrmInvoice::create([
            'crm_contract_id' => $contract->id,
            'invoice_number' => 'INV-003',
            'due_date' => Carbon::now()->subDay(),
            'issue_date' => Carbon::now()->subMonth(),
            'status' => 'sent', // Will be detected as overdue
            'total' => 750,
        ]);

        // Fetch invoices via API
        $response = $this->getJson('/api/client-portal/invoices?crm_client_id=' . $this->client->id);

        $response->assertStatus(200);
        $invoices = $response->json('data');

        // Verify we get all 3 invoices
        $this->assertCount(3, $invoices);

        // Verify outstanding statuses are correct
        $sentInvoice = collect($invoices)->firstWhere('id', $invoice1->id);
        $paidInvoice = collect($invoices)->firstWhere('id', $invoice2->id);
        $overdueInvoice = collect($invoices)->firstWhere('id', $invoice3->id);

        // sent status normalized to pending for client
        $this->assertEquals('pending', $sentInvoice['status']);
        $this->assertEquals('paid', $paidInvoice['status']);
        $this->assertEquals('overdue', $overdueInvoice['status']);

        // Verify we can calculate outstanding total: pending (1000) + overdue (750) = 1750
        $outstandingTotal = collect($invoices)
            ->whereIn('status', ['pending', 'overdue'])
            ->sum('total');
        $expectedOutstanding = 1750;
        $this->assertEquals($expectedOutstanding, $outstandingTotal);
    }
}
