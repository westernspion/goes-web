import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import ServiceControl from '@/components/ServiceControl/ServiceControl'

export default function ServicesPage() {
  return (
    <div>
      <h1 className="text-2xl sm:text-3xl font-bold mb-4 sm:mb-6">Service Control</h1>

      <Alert variant="info" className="mb-4 md:mb-6">
        <AlertTitle className="text-sm sm:text-base">Sudoers Configuration Required</AlertTitle>
        <AlertDescription>
          <p className="text-xs sm:text-sm">
            To enable service control, add the following to{' '}
            <code className="bg-surface px-1 py-0.5 rounded text-xs">
              /etc/sudoers.d/goes-services
            </code>
            :
          </p>
          <pre className="mt-2 p-2 bg-surface rounded text-[0.65rem] sm:text-[0.85rem] overflow-auto whitespace-pre-wrap break-all">
{`pi ALL=(ALL) NOPASSWD: /bin/systemctl start goesrecv.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl stop goesrecv.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl restart goesrecv.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl start goesproc.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl stop goesproc.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl restart goesproc.service`}
          </pre>
        </AlertDescription>
      </Alert>

      <ServiceControl />
    </div>
  )
}
