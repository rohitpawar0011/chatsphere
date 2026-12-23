import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProfileForm } from '../../components/profile-form/profile-form';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [RouterLink, ProfileForm],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.css',
})
export class ProfilePage {}
