import { Component, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-navigation',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './navigation.html',
  styleUrl: './navigation.css',
})
export class Navigation {
  readonly showProfile = input(true);
  readonly showAccount = input(false);
  readonly accountName = input('');
  readonly initials = input('YV');
  readonly boardsPath = input('/');
  readonly photo = input<string | null>(null);
  readonly showMobileSignOut = input(false);
  readonly profileRequested = output<HTMLElement>();
  readonly signOutRequested = output<void>();
}
