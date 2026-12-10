import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Renderer } from '@openuidev/angular-lang';
import { quantumLibrary } from './openui/quantum-library';
import { looksLikeBitcoinAddress } from './sim/balance.service';
import { SimulationService } from './sim/simulation.service';

@Component({
  selector: 'app-root',
  imports: [FormsModule, Renderer],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly sim = inject(SimulationService);
  protected readonly library = quantumLibrary;
  protected readonly address = signal('');
  protected readonly invalid = signal(false);

  protected start(): void {
    const a = this.address().trim();
    if (!looksLikeBitcoinAddress(a)) {
      this.invalid.set(true);
      return;
    }
    this.invalid.set(false);
    this.sim.start(a);
  }

  protected reset(): void {
    this.sim.reset();
    this.address.set('');
  }

  protected busy(): boolean {
    const p = this.sim.phase();
    return p === 'provisioning' || p === 'running';
  }
}
