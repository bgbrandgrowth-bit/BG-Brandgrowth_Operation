<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Register a new user
     */
    public function register(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:8|confirmed',
            'phone' => 'nullable|string|max:20',
            'position' => 'nullable|string|max:255',
            'department' => 'nullable|string|max:255',
        ]);

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'phone' => $request->phone,
            'position' => $request->position,
            'department' => $request->department,
            'is_active' => true,
        ]);

        // Assign default employee role
        $employeeRole = \App\Models\Role::where('slug', 'employee')->first();
        if ($employeeRole) {
            $user->assignRole($employeeRole);
        }

        $user->load('roles.permissions');

        // Build user data with avatar URL
        $userData = $user->toArray();
        if ($user->avatar) {
            $userData['avatar_url'] = url('/storage/' . $user->avatar);
        }

        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'User registered successfully',
            'data' => [
                'user' => $userData,
                'token' => $token,
                'roles' => $user->roles->pluck('slug'),
                'permissions' => $user->getAllPermissions()->pluck('slug'),
            ],
        ], 201);
    }

    /**
     * Login user
     */
    public function login(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        $user = User::where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        if (!$user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Your account has been deactivated.',
            ], 403);
        }

        // Update last login
        $user->update(['last_login_at' => now()]);

        // Load roles and permissions
        $user->load('roles.permissions');

        // Build user data with avatar URL
        $userData = $user->toArray();
        if ($user->avatar) {
            $userData['avatar_url'] = url('/storage/' . $user->avatar);
        }

        // Create token
        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Login successful',
            'data' => [
                'user' => $userData,
                'token' => $token,
                'roles' => $user->roles->pluck('slug'),
                'permissions' => $user->getAllPermissions()->pluck('slug'),
            ],
        ]);
    }

    /**
     * Logout user
     */
    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Logged out successfully',
        ]);
    }

    /**
     * Get authenticated user
     */
    public function me(Request $request)
    {
        $user = $request->user();
        $user->load('roles.permissions');

        // Build user data with avatar URL
        $userData = $user->toArray();
        if ($user->avatar) {
            $userData['avatar_url'] = url('/storage/' . $user->avatar);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'user' => $userData,
                'roles' => $user->roles->pluck('slug'),
                'permissions' => $user->getAllPermissions()->pluck('slug'),
            ],
        ]);
    }

    /**
     * Refresh token
     */
    public function refresh(Request $request)
    {
        // Delete old token
        $request->user()->currentAccessToken()->delete();

        // Create new token
        $token = $request->user()->createToken('auth-token')->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Token refreshed successfully',
            'data' => [
                'token' => $token,
            ],
        ]);
    }
}

