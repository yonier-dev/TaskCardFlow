import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-navigation',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './navigation.html',
  styleUrl: './navigation.css',
})
export class Navigation {
  readonly showAccount = input(false);
  readonly initials = input('YV');
  readonly boardsPath = input('/');
  readonly showProfile = input(true);
  readonly profileRequested = output<void>();
  readonly signOutRequested = output<void>();
}
