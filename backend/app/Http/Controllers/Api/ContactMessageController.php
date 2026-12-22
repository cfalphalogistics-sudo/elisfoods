<?php

namespace App\Http\Controllers\Api;

use App\Filament\Resources\ContactMessages\ContactMessageResource;
use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\User;
use Filament\Actions\Action;
use Filament\Notifications\Notification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ContactMessageController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $message = ContactMessage::create($request->validate([
            'name' => 'required|string|max:100',
            'contact' => 'required|string|max:150',
            'message' => 'required|string|max:3000',
        ]));

        // The message is already saved, so a notification hiccup must not fail the request.
        rescue(fn () => Notification::make()
            ->title('New message from '.e($message->name))
            ->body(e(Str::limit($message->message, 120)))
            ->icon('heroicon-o-envelope')
            ->actions([
                Action::make('view')
                    ->label('Open messages')
                    ->url(ContactMessageResource::getUrl(panel: 'admin'))
                    ->markAsRead(),
            ])
            ->sendToDatabase(User::where('is_admin', true)->get()));

        return response()->json(['success' => true], 201);
    }
}
