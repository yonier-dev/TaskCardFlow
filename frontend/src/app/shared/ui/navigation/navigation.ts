import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-navigation',
  standalone: true,
  templateUrl: './navigation.html',
  styleUrl: './navigation.css',
})
export class Navigation {
  readonly showAccount = input(false);
  readonly initials = input('YV');
  readonly profileRequested = output<void>();
  readonly signOutRequested = output<void>();
}
