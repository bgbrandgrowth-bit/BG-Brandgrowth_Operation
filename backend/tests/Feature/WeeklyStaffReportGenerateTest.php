<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\Reports\WeeklyStaffReportController;
use App\Models\User;
use Illuminate\Http\Request;
use Tests\TestCase;

class WeeklyStaffReportGenerateTest extends TestCase
{
    public function test_it_falls_back_to_the_authenticated_user_when_the_requested_user_is_missing(): void
    {
        $currentUser = new class extends User {
            public $id = 42;

            public function __construct(array $attributes = [])
            {
                parent::__construct($attributes);
            }

            public function hasPermission($permission): bool
            {
                return false;
            }

            public function getKey()
            {
                return $this->id;
            }
        };

        $request = Request::create('/api/reports/weekly-staff/generate', 'POST', [
            'week_start' => '2026-06-22',
            'user_id' => 999999,
        ]);

        $controller = new class extends WeeklyStaffReportController {
            public function resolveTargetUserForTest(Request $request, User $currentUser, ?callable $userRetriever = null): array
            {
                return $this->resolveTargetUser($request, $currentUser, $userRetriever);
            }
        };

        $resolved = $controller->resolveTargetUserForTest($request, $currentUser, function (int $userId): ?User {
            if ($userId === 42) {
                $user = new User();
                $user->id = 42;

                return $user;
            }

            return null;
        });

        $this->assertSame(42, $resolved['targetUserId']);
        $this->assertInstanceOf(User::class, $resolved['targetUser']);
        $this->assertSame(42, $resolved['targetUser']->id);
    }
}
