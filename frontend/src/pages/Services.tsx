import { Box, Typography, Alert, AlertTitle } from '@mui/material'
import ServiceControl from '../components/ServiceControl/ServiceControl'

export default function ServicesPage() {
  return (
    <Box>
      <Typography variant="h4" gutterBottom sx={{ fontSize: { xs: '1.5rem', sm: '2rem', md: '2.125rem' } }}>
        Service Control
      </Typography>

      <Alert severity="info" sx={{ mb: { xs: 2, md: 3 } }}>
        <AlertTitle sx={{ fontSize: { xs: '0.875rem', sm: '1rem' } }}>Sudoers Configuration Required</AlertTitle>
        <Typography variant="body2" sx={{ fontSize: { xs: '0.75rem', sm: '0.875rem' } }}>
          To enable service control, add the following to{' '}
          <code>/etc/sudoers.d/goes-services</code>:
        </Typography>
        <Box
          component="pre"
          sx={{
            mt: 1,
            p: 1,
            bgcolor: 'background.paper',
            borderRadius: 1,
            fontSize: { xs: '0.65rem', sm: '0.85rem' },
            overflow: 'auto',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
          }}
        >
{`pi ALL=(ALL) NOPASSWD: /bin/systemctl start goesrecv.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl stop goesrecv.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl restart goesrecv.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl start goesproc.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl stop goesproc.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl restart goesproc.service`}
        </Box>
      </Alert>

      <ServiceControl />
    </Box>
  )
}
