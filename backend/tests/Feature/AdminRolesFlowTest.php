<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AdminRolesFlowTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // These tests target controller behavior directly.
        $this->withoutMiddleware();

        $this->resetSchema();

        $usersView = Permission::create([
            'name' => 'View Users',
            'slug' => 'users.view',
            'module' => 'users',
        ]);

        $adminRole = Role::create([
            'name' => 'System Admin',
            'slug' => 'sys-admin',
            'is_active' => true,
        ]);
        $adminRole->permissions()->attach($usersView->id);

        $authUser = User::factory()->create([
            'date_of_birth' => '1990-01-01',
            'is_active' => true,
        ]);
        $authUser->roles()->attach($adminRole->id);

        $this->actingAs($authUser);
    }

    private function resetSchema(): void
    {
        Schema::disableForeignKeyConstraints();
        Schema::dropIfExists('permission_role');
        Schema::dropIfExists('role_user');
        Schema::dropIfExists('permissions');
        Schema::dropIfExists('roles');
        Schema::dropIfExists('users');
        Schema::dropIfExists('departments');
        Schema::dropIfExists('positions');
        Schema::enableForeignKeyConstraints();

        Schema::create('departments', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('slug')->nullable();
            $table->timestamps();
        });

        Schema::create('positions', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->unsignedBigInteger('department_id')->nullable();
            $table->timestamps();
        });

        Schema::create('users', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->string('password');
            $table->timestamp('email_verified_at')->nullable();
            $table->string('employee_id')->nullable();
            $table->string('department')->nullable();
            $table->unsignedBigInteger('department_id')->nullable();
            $table->string('position')->nullable();
            $table->unsignedBigInteger('position_id')->nullable();
            $table->date('date_of_birth')->nullable();
            $table->boolean('is_active')->default(true);
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('roles', function (Blueprint $table): void {
            $table->id();
            $table->string('name')->unique();
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('permissions', function (Blueprint $table): void {
            $table->id();
            $table->string('name')->unique();
            $table->string('slug')->unique();
            $table->string('module');
            $table->text('description')->nullable();
            $table->timestamps();
        });

        Schema::create('role_user', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('role_id');
            $table->unsignedBigInteger('user_id');
            $table->timestamps();
            $table->unique(['role_id', 'user_id']);
        });

        Schema::create('permission_role', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('permission_id');
            $table->unsignedBigInteger('role_id');
            $table->timestamps();
            $table->unique(['permission_id', 'role_id']);
        });
    }

    public function test_can_create_and_edit_custom_role_with_permissions(): void
    {
        $permA = Permission::create([
            'name' => 'QA Review',
            'slug' => 'qa.review',
            'module' => 'quality',
        ]);

        $permB = Permission::create([
            'name' => 'QA Approve',
            'slug' => 'qa.approve',
            'module' => 'quality',
        ]);

        $create = $this->postJson('/api/admin/roles', [
            'name' => 'QA Supervisor',
            'description' => 'QA custom role',
            'permissions' => [$permA->id],
        ]);

        $create->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.slug', 'qa-supervisor');

        $roleId = (int) $create->json('data.id');

        $update = $this->putJson("/api/admin/roles/{$roleId}", [
            'name' => 'QA Lead',
            'permissions' => [$permA->id, $permB->id],
        ]);

        $update->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.slug', 'qa-lead')
            ->assertJsonCount(2, 'data.permissions');

        $this->assertDatabaseHas('roles', [
            'id' => $roleId,
            'name' => 'QA Lead',
            'slug' => 'qa-lead',
        ]);
    }

    public function test_rejects_custom_role_name_that_maps_to_reserved_slug(): void
    {
        $response = $this->postJson('/api/admin/roles', [
            'name' => 'Admin',
            'description' => 'Should fail because slug is reserved',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    public function test_user_update_requires_at_least_one_role_when_roles_payload_is_sent(): void
    {
        $employeeRole = Role::create([
            'name' => 'Employee',
            'slug' => 'employee',
            'is_active' => true,
        ]);

        $managerRole = Role::create([
            'name' => 'Manager',
            'slug' => 'manager',
            'is_active' => true,
        ]);

        $user = User::factory()->create([
            'date_of_birth' => '1995-01-01',
        ]);
        $user->roles()->attach($employeeRole->id);

        $invalid = $this->putJson("/api/admin/users/{$user->id}", [
            'roles' => [],
        ]);

        $invalid->assertStatus(422)
            ->assertJsonValidationErrors('roles');

        $valid = $this->putJson("/api/admin/users/{$user->id}", [
            'roles' => [$managerRole->id],
        ]);

        $valid->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('role_user', [
            'user_id' => $user->id,
            'role_id' => $managerRole->id,
        ]);
        $this->assertDatabaseMissing('role_user', [
            'user_id' => $user->id,
            'role_id' => $employeeRole->id,
        ]);
    }

    public function test_assign_roles_endpoint_rejects_empty_role_list(): void
    {
        $employeeRole = Role::create([
            'name' => 'Employee',
            'slug' => 'employee',
            'is_active' => true,
        ]);

        $user = User::factory()->create([
            'date_of_birth' => '1995-01-01',
        ]);
        $user->roles()->attach($employeeRole->id);

        $response = $this->postJson("/api/admin/users/{$user->id}/roles", [
            'roles' => [],
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors('roles');
    }
}
