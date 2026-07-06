import { TicketStatusVO } from '../../../src/domain/value-objects/TicketStatus'
import { ValidationError } from '../../../src/shared/errors/AppError'

describe('TicketStatusVO', () => {
  describe('valid transitions', () => {
    it('allows open → assigned', () => {
      const status = TicketStatusVO.from('open')
      const next = status.transitionTo('assigned')
      expect(next.getValue()).toBe('assigned')
    })

    it('allows assigned → in_progress', () => {
      const status = TicketStatusVO.from('assigned')
      const next = status.transitionTo('in_progress')
      expect(next.getValue()).toBe('in_progress')
    })

    it('allows in_progress → resolved', () => {
      const status = TicketStatusVO.from('in_progress')
      const next = status.transitionTo('resolved')
      expect(next.getValue()).toBe('resolved')
    })

    it('allows resolved → closed', () => {
      const status = TicketStatusVO.from('resolved')
      const next = status.transitionTo('closed')
      expect(next.getValue()).toBe('closed')
    })

    it('allows escalated → assigned', () => {
      const status = TicketStatusVO.from('escalated')
      const next = status.transitionTo('assigned')
      expect(next.getValue()).toBe('assigned')
    })
  })

  describe('invalid transitions', () => {
    it('rejects open → resolved directly', () => {
      const status = TicketStatusVO.from('open')
      expect(() => status.transitionTo('resolved'))
        .toThrow(ValidationError)
    })

    it('rejects closed → any state (terminal)', () => {
      const status = TicketStatusVO.from('closed')
      expect(() => status.transitionTo('open')).toThrow(ValidationError)
    })

    it('rejects assigned → resolved (skips in_progress)', () => {
      const status = TicketStatusVO.from('assigned')
      expect(() => status.transitionTo('resolved')).toThrow(ValidationError)
    })
  })

  describe('isTerminal', () => {
    it('returns true only for closed', () => {
      expect(TicketStatusVO.from('closed').isTerminal()).toBe(true)
      expect(TicketStatusVO.from('open').isTerminal()).toBe(false)
      expect(TicketStatusVO.from('resolved').isTerminal()).toBe(false)
    })
  })
})
